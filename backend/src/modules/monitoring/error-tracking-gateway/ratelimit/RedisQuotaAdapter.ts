import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Redis from "ioredis";
import { IQuotaPort, QuotaDecision } from "./IQuotaPort";

/**
 * RedisQuotaAdapter — the real per-tenant ingest quota for the Sentry gateway
 * (spec §13/§14.3). Fixed-window INCR + EXPIRE on Redis/Valkey, mirroring the
 * API-key IngestionRateLimiterService so the two share one proven counting
 * shape. When a tenant exceeds its window the gateway returns 429 with the
 * computed Retry-After.
 *
 * Fail-OPEN: any Redis error is caught, logged at WARN, and treated as NOT
 * limited — a counter-store outage must never block legitimate error ingestion
 * (losing errors is worse than briefly skipping a quota). Non-prod environments
 * use an effectively-unlimited ceiling so local/staging load is never throttled.
 *
 * RUNTIME-VERIFY: the INCR/EXPIRE path compiles + is unit-tested with a mocked
 * ioredis, but has not been exercised against a live Redis/Valkey this session.
 */
const WINDOW_SECONDS = 60;
const PROD_DEFAULT_LIMIT = 500; // error events per tenant per minute
const NON_PROD_LIMIT = 100_000; // effectively unlimited off-prod
const KEY_PREFIX = "error_gateway_quota";

@Injectable()
export class RedisQuotaAdapter implements IQuotaPort, OnModuleDestroy {
  private readonly logger = new Logger(RedisQuotaAdapter.name);
  private readonly redis: Redis;

  constructor(private readonly configService: ConfigService) {
    this.redis = new Redis({
      host:
        this.configService.get<string>("VALKEY_HOST") ||
        this.configService.get<string>("REDIS_HOST") ||
        "localhost",
      port: parseInt(
        this.configService.get<string>("VALKEY_PORT") ||
          this.configService.get<string>("REDIS_PORT") ||
          "6379",
        10,
      ),
      password:
        this.configService.get<string>("VALKEY_PASSWORD") ||
        this.configService.get<string>("REDIS_PASSWORD") ||
        undefined,
      db: parseInt(
        this.configService.get<string>("VALKEY_RATE_LIMIT_DB") ||
          this.configService.get<string>("REDIS_RATE_LIMIT_DB") ||
          "1",
        10,
      ),
      lazyConnect: true,
      enableOfflineQueue: false,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => {});
  }

  /**
   * Increment the tenant's window counter and decide whether it is now limited.
   * Returns a positive retryAfter (seconds until the window resets) when limited.
   */
  async check(project: { tenantId: string }): Promise<QuotaDecision> {
    const limit = this.resolveLimit();
    const nowSec = Math.floor(Date.now() / 1000);
    const windowStart = Math.floor(nowSec / WINDOW_SECONDS) * WINDOW_SECONDS;
    const resetAt = windowStart + WINDOW_SECONDS;
    const redisKey = `${KEY_PREFIX}:${project.tenantId}:${windowStart}`;

    try {
      const count = await this.redis.incr(redisKey);

      // Set TTL on first increment (2× window for safety).
      if (count === 1) {
        await this.redis.expire(redisKey, WINDOW_SECONDS * 2);
      }

      if (count > limit) {
        const retryAfter = Math.max(1, resetAt - Math.floor(Date.now() / 1000));
        return { limited: true, retryAfter };
      }

      return { limited: false, retryAfter: 0 };
    } catch (err) {
      this.logger.warn(
        `Quota Redis error for tenant ${project.tenantId}: ${(err as Error).message} — failing open`,
      );
      return { limited: false, retryAfter: 0 };
    }
  }

  /**
   * Resolve the per-minute ceiling. Non-production is effectively unlimited;
   * production reads ERROR_GATEWAY_QUOTA_PER_MIN, falling back to the default.
   */
  resolveLimit(): number {
    const env = process.env.NODE_ENV;
    const isProduction = !env || env === "production";
    if (!isProduction) {
      return NON_PROD_LIMIT;
    }
    const configured = parseInt(
      this.configService.get<string>("ERROR_GATEWAY_QUOTA_PER_MIN") || "",
      10,
    );
    return Number.isFinite(configured) && configured > 0
      ? configured
      : PROD_DEFAULT_LIMIT;
  }
}
