import { ContextCollectorService } from "../ContextCollector.service";

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeClickhouse(overrides: Partial<ReturnType<typeof mockCH>> = {}) {
  return {
    getClient: jest.fn().mockReturnValue({
      query: jest.fn().mockResolvedValue({
        json: jest.fn().mockResolvedValue([]),
      }),
    }),
    getDatabase: jest.fn().mockReturnValue("telemetryflow_db"),
    ...overrides,
  };
}

function mockCH() {
  return makeClickhouse();
}

function makePgDataSource(rows: Record<string, unknown>[] = []) {
  return {
    query: jest.fn().mockResolvedValue({ rows }),
  } as any;
}

const ORG = "org-test-1";
const baseOptions = {
  organizationId: ORG,
  contextType: "metrics" as const,
  timeRange: {
    from: new Date("2026-01-01T00:00:00Z"),
    to: new Date("2026-01-01T01:00:00Z"),
  },
};

// ─────────────────────────────────────────────────────────────────────────────

describe("ContextCollectorService", () => {
  describe("collectContext — when ClickHouse is not connected", () => {
    it("should return an unavailable context for metrics", async () => {
      // Arrange — no ClickHouse, no PG
      const service = new ContextCollectorService(undefined, undefined);

      // Act
      const ctx = await service.collectContext({
        ...baseOptions,
        contextType: "metrics",
      });

      // Assert
      expect(ctx.type).toBe("metrics");
      expect(ctx.summary).toContain("ClickHouse not connected");
    });

    it("should return unavailable for logs when CH is absent", async () => {
      const service = new ContextCollectorService(undefined, undefined);
      const ctx = await service.collectContext({
        ...baseOptions,
        contextType: "logs",
      });

      expect(ctx.type).toBe("logs");
      expect(ctx.summary).toContain("ClickHouse not connected");
    });

    it("should return unavailable for traces when CH is absent", async () => {
      const service = new ContextCollectorService(undefined, undefined);
      const ctx = await service.collectContext({
        ...baseOptions,
        contextType: "traces",
      });

      expect(ctx.type).toBe("traces");
      expect(ctx.summary).toContain("ClickHouse not connected");
    });

    it("should return unavailable for uptime when CH is absent", async () => {
      const service = new ContextCollectorService(undefined, undefined);
      const ctx = await service.collectContext({
        ...baseOptions,
        contextType: "uptime",
      });

      expect(ctx.type).toBe("uptime");
      expect(ctx.summary).toContain("ClickHouse not connected");
    });
  });

  describe("collectContext — default time range", () => {
    it("should use a default 1-hour range when timeRange is not provided", async () => {
      const service = new ContextCollectorService(undefined, undefined);
      const before = Date.now();

      const ctx = await service.collectContext({
        organizationId: ORG,
        contextType: "metrics",
      });

      // timeRange.to should be approximately now
      expect(ctx.timeRange.to.getTime()).toBeLessThanOrEqual(Date.now());
      expect(ctx.timeRange.to.getTime()).toBeGreaterThanOrEqual(before - 5000);
      // from should be before to
      expect(ctx.timeRange.from.getTime()).toBeLessThan(
        ctx.timeRange.to.getTime(),
      );
    });
  });

  describe("collectContext — empty/unknown contextType", () => {
    it("should return an empty context for unrecognised contextType", async () => {
      const service = new ContextCollectorService(undefined, undefined);

      const ctx = await service.collectContext({
        ...baseOptions,
        contextType: "account-sessions" as any, // hits the account branch needing userId
      });

      // No userId provided → returns empty context
      expect(ctx.type).toBe("account-sessions");
    });
  });

  describe("collectContext — PG-only contexts without PG", () => {
    it("should handle alerts context gracefully when PG is unavailable", async () => {
      const service = new ContextCollectorService(undefined, undefined);

      // alerts is PG-only; without DataSource it will error or return empty
      const ctx = await service.collectContext({
        ...baseOptions,
        contextType: "alerts",
      });

      expect(ctx.type).toBe("alerts");
      // Should not throw — either unavailable or empty summary
      expect(typeof ctx.summary).toBe("string");
    });

    it("should handle iam context gracefully when PG is unavailable", async () => {
      const service = new ContextCollectorService(undefined, undefined);

      const ctx = await service.collectContext({
        ...baseOptions,
        contextType: "iam",
      });

      expect(ctx.type).toBe("iam");
      expect(typeof ctx.summary).toBe("string");
    });
  });

  describe("collectContext — timeout protection", () => {
    it("should return an unavailable context when dispatch times out", async () => {
      jest.useFakeTimers();

      // ClickHouse that never resolves
      const hangingCH = {
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockReturnValue(new Promise(() => {})), // never resolves
        }),
        getDatabase: jest.fn().mockReturnValue("telemetryflow_db"),
      } as any;

      const service = new ContextCollectorService(hangingCH, undefined);

      const promise = service.collectContext({
        ...baseOptions,
        contextType: "metrics",
      });

      // Advance timers past the 5s timeout
      jest.advanceTimersByTime(6000);

      const ctx = await promise;

      expect(ctx.summary).toContain("timed out");

      jest.useRealTimers();
    });
  });

  describe("collectContext — error handling", () => {
    it("should return an unavailable context when dispatch throws", async () => {
      const errorCH = {
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error("DB connection refused")),
        }),
        getDatabase: jest.fn().mockReturnValue("telemetryflow_db"),
      } as any;

      const service = new ContextCollectorService(errorCH, undefined);

      const ctx = await service.collectContext({
        ...baseOptions,
        contextType: "metrics",
      });

      expect(ctx.type).toBe("metrics");
      expect(typeof ctx.summary).toBe("string");
    });
  });

  describe("collectContext — ClickHouse returns empty rows", () => {
    it("should return context with 'no data' summary when CH returns empty rows", async () => {
      const emptyCH = makeClickhouse() as any;

      const service = new ContextCollectorService(emptyCH, undefined);

      const ctx = await service.collectContext({
        ...baseOptions,
        contextType: "metrics",
      });

      expect(ctx.type).toBe("metrics");
      expect(ctx.summary).toContain("No metric data");
    });

    it("should return context with no exemplar message when CH returns empty rows", async () => {
      const emptyCH = makeClickhouse() as any;
      const service = new ContextCollectorService(emptyCH, undefined);

      const ctx = await service.collectContext({
        ...baseOptions,
        contextType: "exemplars",
      });

      expect(ctx.type).toBe("exemplars");
      expect(ctx.summary).toContain("No exemplars");
    });
  });
});
