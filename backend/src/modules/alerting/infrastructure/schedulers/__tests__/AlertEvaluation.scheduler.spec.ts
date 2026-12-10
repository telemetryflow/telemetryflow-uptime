import { AlertEvaluationScheduler } from "../AlertEvaluation.scheduler";
import type { AlertRule } from "../../../domain/aggregates/AlertRule";

/**
 * Focused regression tests for the "never fire on synthetic signal" guarantee of
 * executeRuleQuery: a ClickHouse query ERROR (or no-data) must leave the metric
 * ABSENT from the returned values map so a `<`/`<=`/`==` comparator cannot
 * false-fire, while a GENUINE count/value (including 0) is still applied so real
 * dead-service rules keep firing.
 */
describe("AlertEvaluationScheduler.executeRuleQuery (phantom-fire guard)", () => {
  const ORG_ID = "org-1";
  const METRIC = "error_log_count";

  function buildRule(overrides: Partial<Record<string, unknown>> = {}): AlertRule {
    const defaults: Record<string, unknown> = {
      getQueryLanguage: () => "tfql",
      getQueryString: () => 'service_name="api" severity="error"',
      getConditions: () => [{ metric: METRIC, operator: "lt", value: 10 }],
      getName: () => "error logs < 10",
      getQueryTarget: () => undefined,
      getOrganizationId: () => ORG_ID,
      getTimeWindow: () => 5,
    };
    const merged = { ...defaults, ...overrides };
    return merged as unknown as AlertRule;
  }

  function buildScheduler(clickhouseService: unknown): AlertEvaluationScheduler {
    return new AlertEvaluationScheduler(
      {} as never, // configService
      {} as never, // alertRuleRepository
      {} as never, // alertInstanceRepository
      {} as never, // notificationChannelService
      clickhouseService as never,
      {} as never, // snapshotService
      {} as never, // eventBus
    );
  }

  const invoke = (
    scheduler: AlertEvaluationScheduler,
    rule: AlertRule,
  ): Promise<Record<string, number>> =>
    (
      scheduler as unknown as {
        executeRuleQuery: (r: AlertRule) => Promise<Record<string, number>>;
      }
    ).executeRuleQuery(rule);

  it("leaves the metric ABSENT when the TFQL log-count query errors (no phantom fire)", async () => {
    const clickhouse = {
      countLogs: jest.fn().mockRejectedValue(new Error("ClickHouse unavailable")),
      qualifyTable: (t: string) => `db.${t}`,
    };
    const scheduler = buildScheduler(clickhouse);

    const values = await invoke(scheduler, buildRule());

    expect(clickhouse.countLogs).toHaveBeenCalledTimes(1);
    expect(values).not.toHaveProperty(METRIC);
    expect(Object.keys(values)).toHaveLength(0);
  });

  it("applies a GENUINE count of 0 so real dead-service '< X' rules still fire", async () => {
    const clickhouse = {
      countLogs: jest.fn().mockResolvedValue(0),
      qualifyTable: (t: string) => `db.${t}`,
    };
    const scheduler = buildScheduler(clickhouse);

    const values = await invoke(scheduler, buildRule());

    expect(values[METRIC]).toBe(0);
  });

  it("applies a real count above the old 10k cap (no saturation)", async () => {
    const clickhouse = {
      countLogs: jest.fn().mockResolvedValue(25000),
      qualifyTable: (t: string) => `db.${t}`,
    };
    const scheduler = buildScheduler(clickhouse);

    const values = await invoke(scheduler, buildRule());

    expect(values[METRIC]).toBe(25000);
  });

  it("leaves the metric ABSENT when a PromQL query returns no data", async () => {
    const clickhouse = {
      queryMetrics: jest.fn().mockResolvedValue([]),
      qualifyTable: (t: string) => `db.${t}`,
    };
    const scheduler = buildScheduler(clickhouse);

    const rule = buildRule({
      getQueryLanguage: () => "promql",
      getQueryString: () => "cpu_usage",
      getConditions: () => [{ metric: "cpu_usage", operator: "lt", value: 80 }],
      getName: () => "cpu < 80",
    });

    const values = await invoke(scheduler, rule);

    expect(values).not.toHaveProperty("cpu_usage");
    expect(Object.keys(values)).toHaveLength(0);
  });

  it("leaves the metric ABSENT when a PromQL query errors", async () => {
    const clickhouse = {
      queryMetrics: jest.fn().mockRejectedValue(new Error("ClickHouse unavailable")),
      qualifyTable: (t: string) => `db.${t}`,
    };
    const scheduler = buildScheduler(clickhouse);

    const rule = buildRule({
      getQueryLanguage: () => "promql",
      getQueryString: () => "cpu_usage",
      getConditions: () => [{ metric: "cpu_usage", operator: "lt", value: 80 }],
      getName: () => "cpu < 80",
    });

    const values = await invoke(scheduler, rule);

    expect(values).not.toHaveProperty("cpu_usage");
  });

  it("applies a real PromQL value when data exists", async () => {
    const clickhouse = {
      queryMetrics: jest
        .fn()
        .mockResolvedValue([{ value: 12 }, { value: 42 }]),
      qualifyTable: (t: string) => `db.${t}`,
    };
    const scheduler = buildScheduler(clickhouse);

    const rule = buildRule({
      getQueryLanguage: () => "promql",
      getQueryString: () => "cpu_usage",
      getConditions: () => [{ metric: "cpu_usage", operator: "gt", value: 80 }],
      getName: () => "cpu > 80",
    });

    const values = await invoke(scheduler, rule);

    // latest row wins
    expect(values["cpu_usage"]).toBe(42);
  });
});
