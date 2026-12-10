import { Test, TestingModule } from "@nestjs/testing";
import { ConfigService } from "@nestjs/config";
import { RedisQuotaAdapter } from "../RedisQuotaAdapter";

// ── Mock ioredis ─────────────────────────────────────────────────────────────

const mockRedisInstance = {
  incr: jest.fn(),
  expire: jest.fn(),
  quit: jest.fn().mockResolvedValue("OK"),
};

jest.mock("ioredis", () => jest.fn(() => mockRedisInstance));

// ─────────────────────────────────────────────────────────────────────────────

describe("RedisQuotaAdapter", () => {
  let adapter: RedisQuotaAdapter;
  const originalNodeEnv = process.env.NODE_ENV;

  async function build(configValues: Record<string, string | undefined> = {}) {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RedisQuotaAdapter,
        {
          provide: ConfigService,
          useValue: { get: jest.fn((k: string) => configValues[k]) },
        },
      ],
    }).compile();
    return module.get<RedisQuotaAdapter>(RedisQuotaAdapter);
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    mockRedisInstance.expire.mockResolvedValue(1);
    adapter = await build();
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  describe("check()", () => {
    it("first request in window → not limited, EXPIRE set to 2× window", async () => {
      process.env.NODE_ENV = "production";
      mockRedisInstance.incr.mockResolvedValue(1);

      const result = await adapter.check({ tenantId: "org-1" });

      expect(result.limited).toBe(false);
      expect(result.retryAfter).toBe(0);
      expect(mockRedisInstance.expire).toHaveBeenCalledWith(
        expect.stringMatching(/^error_gateway_quota:org-1:/),
        120,
      );
    });

    it("count exactly at limit → not limited", async () => {
      process.env.NODE_ENV = "production";
      mockRedisInstance.incr.mockResolvedValue(500);

      const result = await adapter.check({ tenantId: "org-1" });

      expect(result.limited).toBe(false);
    });

    it("count over limit → limited with positive retryAfter", async () => {
      process.env.NODE_ENV = "production";
      mockRedisInstance.incr.mockResolvedValue(501);

      const result = await adapter.check({ tenantId: "org-1" });

      expect(result.limited).toBe(true);
      expect(result.retryAfter).toBeGreaterThan(0);
      expect(result.retryAfter).toBeLessThanOrEqual(60);
    });

    it("EXPIRE is NOT called when count > 1 (TTL already set)", async () => {
      process.env.NODE_ENV = "production";
      mockRedisInstance.incr.mockResolvedValue(5);

      await adapter.check({ tenantId: "org-1" });

      expect(mockRedisInstance.expire).not.toHaveBeenCalled();
    });

    it("Redis error → fails open (not limited), WARN logged with tenant", async () => {
      process.env.NODE_ENV = "production";
      mockRedisInstance.incr.mockRejectedValue(new Error("ECONNREFUSED"));
      const warnSpy = jest
        .spyOn((adapter as unknown as { logger: { warn: jest.Mock } }).logger, "warn")
        .mockImplementation(() => {});

      const result = await adapter.check({ tenantId: "org-xyz" });

      expect(result.limited).toBe(false);
      expect(result.retryAfter).toBe(0);
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("org-xyz"));
    });

    it("uses error_gateway_quota:{tenantId}:{windowStart} as the Redis key", async () => {
      process.env.NODE_ENV = "production";
      mockRedisInstance.incr.mockResolvedValue(1);
      const windowStart = Math.floor(Date.now() / 1000 / 60) * 60;

      await adapter.check({ tenantId: "tenant-abc" });

      expect(mockRedisInstance.incr).toHaveBeenCalledWith(
        `error_gateway_quota:tenant-abc:${windowStart}`,
      );
    });
  });

  describe("resolveLimit()", () => {
    it("production, no override → default 500/min", async () => {
      process.env.NODE_ENV = "production";
      adapter = await build();
      expect(adapter.resolveLimit()).toBe(500);
    });

    it("production, ERROR_GATEWAY_QUOTA_PER_MIN set → uses it", async () => {
      process.env.NODE_ENV = "production";
      adapter = await build({ ERROR_GATEWAY_QUOTA_PER_MIN: "1200" });
      expect(adapter.resolveLimit()).toBe(1200);
    });

    it("production, invalid override → default 500/min", async () => {
      process.env.NODE_ENV = "production";
      adapter = await build({ ERROR_GATEWAY_QUOTA_PER_MIN: "nonsense" });
      expect(adapter.resolveLimit()).toBe(500);
    });

    it("development → effectively unlimited (ignores override)", async () => {
      process.env.NODE_ENV = "development";
      adapter = await build({ ERROR_GATEWAY_QUOTA_PER_MIN: "10" });
      expect(adapter.resolveLimit()).toBe(100_000);
    });

    it("NODE_ENV unset → production ceiling applies", async () => {
      delete process.env.NODE_ENV;
      adapter = await build();
      expect(adapter.resolveLimit()).toBe(500);
    });
  });
});
