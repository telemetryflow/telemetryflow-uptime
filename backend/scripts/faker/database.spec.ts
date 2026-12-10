import { makeContext } from "./context";
import { generateDatabase, DB_ENGINES } from "./database";

const FROM = Date.UTC(2026, 7, 17, 0, 0);
const NOW = FROM + 6 * 3600_000;

function makeCtx() {
  return makeContext({ orgId: "org-1", from: FROM, now: NOW, seed: 1414 });
}

describe("database generator", () => {
  it("instances carry the full unique business key columns", () => {
    const b = generateDatabase(makeCtx());
    expect(b.instances).toHaveLength(4);
    const keys = new Set<string>();
    for (const i of b.instances) {
      expect(i.organization_id).toBe("org-1");
      expect(["postgresql", "mysql", "clickhouse"]).toContain(i.type);
      expect(i.status).toBe("online");
      keys.add(`${i.organization_id}|${i.host}|${i.port}|${i.database_name}|${i.type}`);
    }
    expect(keys.size).toBe(b.instances.length); // conflict target uniqueness
  });

  it("QAN follows power-law: top digests take most calls", () => {
    const b = generateDatabase(makeCtx());
    const byInstance = new Map<string, number[]>();
    for (const q of b.qan) {
      const list = byInstance.get(q.instance_id) ?? [];
      list.push(q.calls);
      byInstance.set(q.instance_id, list);
    }
    for (const [instanceId, calls] of byInstance) {
      const sorted = [...calls].sort((a, b2) => b2 - a);
      const total = calls.reduce((a, b2) => a + b2, 0);
      expect(sorted[0] / total).toBeGreaterThan(0.2); // single hottest digest >20%
      expect(instanceId).toBeDefined();
    }
    // integrity invariants
    for (const q of b.qan) {
      expect(q.total_time_us).toBe(q.avg_time_us * q.calls);
      expect(q.max_time_us).toBeGreaterThanOrEqual(q.avg_time_us);
      expect(Number.isInteger(q.max_time_us)).toBe(true);
    }
  });

  it("every QAN/metric row maps to a valid engine CH table", () => {
    const b = generateDatabase(makeCtx());
    const validQan = new Set(DB_ENGINES.map((e) => e.queriesTable));
    const validMetric = new Set(DB_ENGINES.map((e) => e.metricsTable));
    expect(b.qanTables.length).toBe(b.qan.length);
    expect(b.metricTables.length).toBe(b.metrics.length);
    for (const t of b.qanTables) expect(validQan).toContain(t);
    for (const t of b.metricTables) expect(validMetric).toContain(t);
  });

  it("engine metrics respect physical bounds", () => {
    const b = generateDatabase(makeCtx());
    const instanceIds = new Set(b.instances.map((i) => i.id));
    for (const m of b.metrics) {
      expect(instanceIds.has(m.instance_id)).toBe(true);
      // exact ratio metrics only — "duration" contains the substring "ratio"
      if (m.metric_name.endsWith("_ratio")) {
        expect(m.value).toBeGreaterThanOrEqual(90);
        expect(m.value).toBeLessThanOrEqual(100);
      }
      if (m.metric_name.includes("connections") || m.metric_name.includes("threads_connected")) {
        expect(m.value).toBeGreaterThan(0);
      }
      if (m.metric_name.includes("replication_lag_ms") || m.metric_name.includes("query_duration_ms")) expect(m.value).toBeGreaterThanOrEqual(0);
      if (m.metric_name.includes("deadlocks")) expect(m.value).toBeGreaterThanOrEqual(0);
      const ts = Date.parse(m.timestamp + "Z");
      expect(ts).toBeGreaterThanOrEqual(FROM);
      expect(ts).toBeLessThanOrEqual(NOW);
    }
  });

  it("postgres has replication_lag + cache_hit metrics; clickhouse has merge metrics", () => {
    const b = generateDatabase(makeCtx());
    const names = new Set(b.metrics.map((m) => m.metric_name));
    expect(names.has("db.postgresql.replication_lag_ms")).toBe(true);
    expect(names.has("db.postgresql.cache_hit_ratio")).toBe(true);
    expect(names.has("db.clickhouse.merges_in_progress")).toBe(true);
    expect(names.has("db.mysql.slow_queries")).toBe(true);
  });

  it("is deterministic", () => {
    expect(generateDatabase(makeCtx())).toEqual(generateDatabase(makeCtx()));
  });
});
