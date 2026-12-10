import { DbUniversalMetricRouter } from "../DbUniversalMetricRouter";

/**
 * DbUniversalMetricRouter — verifies the instance_id resolution contract that
 * makes DB-Monitoring dashboards (which filter by the inventory UUID) light up.
 * The stored `instance_id` MUST resolve to the inventory UUID for every
 * agent-reported shape that can legitimately point at a registered instance.
 */
const INV_ID = "11111111-1111-1111-1111-111111111111";
const ORG = "org-1";

type Attrs = Record<string, string>;

function rec(attrs: Attrs, metric = "db.clickhouse.system.Query") {
  return {
    timestamp: new Date("2026-01-01T00:00:00Z"),
    metric_name: metric,
    metric_type: "gauge" as const,
    service_name: "clickhouse",
    value: 1,
    organization_id: ORG,
    resource_attributes: attrs,
  };
}

/** Mock ClickHouseService: captures the rows written to db_*_metrics tables. */
function makeClickhouseMock() {
  const insert = jest.fn();
  return {
    getDatabase: () => "telemetryflow_db",
    getClient: () => ({ insert }),
  } as any;
}

function makeDataSourceMock(rows: any[]) {
  const owned = rows.map((r) => ({ organization_id: ORG, ...r }));
  return { query: jest.fn().mockResolvedValue(owned) } as any;
}

/** Load inventory map + route a batch; return the rows written for clickhouse. */
async function routeAndCollect(router: DbUniversalMetricRouter, records: any[]) {
  await (router as any).refreshInventoryMap();
  const split = router.splitBatch(records);
  await router.routeToDbMonitoring(split.dbMetrics);
  const ch = (router as any).clickhouse;
  const call = ch.getClient().insert.mock.calls.find(
    (c: any[]) => c[0]?.table?.includes("db_clickhouse_metrics"),
  );
  return call ? (call[0].values as any[]) : [];
}

describe("DbUniversalMetricRouter — instance_id resolution", () => {
  it("keeps a raw agent id that is already the inventory UUID", async () => {
    const ds = makeDataSourceMock([
      { id: INV_ID, host: "clickhouse-1", type: "clickhouse", metadata: {} },
    ]);
    const router = new DbUniversalMetricRouter(makeClickhouseMock(), ds);
    const rows = await routeAndCollect(router, [
      rec({ "db.instance.id": INV_ID }),
    ]);
    expect(rows[0].instance_id).toBe(INV_ID);
  });

  it("resolves via normalized host:type match (case + port drift)", async () => {
    const ds = makeDataSourceMock([
      { id: INV_ID, host: "clickhouse-1", type: "clickhouse", metadata: {} },
    ]);
    const router = new DbUniversalMetricRouter(makeClickhouseMock(), ds);
    const rows = await routeAndCollect(router, [
      rec({ "net.host.name": "ClickHouse-1:8123" }),
      rec({ "net.host.name": "clickhouse-1" }),
    ]);
    expect(rows[0].instance_id).toBe(INV_ID); // normalized case+port
    expect(rows[1].instance_id).toBe(INV_ID);
  });

  it("falls back to host-only when inventory type differs from derived type", async () => {
    // Inventory type is "ClickHouse" (capitalized); derived metric type is
    // "clickhouse" → composite host:type misses, host-only must still resolve.
    const ds = makeDataSourceMock([
      { id: INV_ID, host: "ch-host", type: "ClickHouse", metadata: {} },
    ]);
    const router = new DbUniversalMetricRouter(makeClickhouseMock(), ds);
    const rows = await routeAndCollect(router, [
      rec({ "net.host.name": "ch-host" }),
    ]);
    expect(rows[0].instance_id).toBe(INV_ID);
  });

  it("treats db.instance.id as a host when net.host.name is absent", async () => {
    const ds = makeDataSourceMock([
      { id: INV_ID, host: "clickhouse-1", type: "clickhouse", metadata: {} },
    ]);
    const router = new DbUniversalMetricRouter(makeClickhouseMock(), ds);
    const rows = await routeAndCollect(router, [
      rec({ "db.instance.id": "clickhouse-1" }),
    ]);
    expect(rows[0].instance_id).toBe(INV_ID);
  });

  it("resolves via a metadata agent_instance_id alias", async () => {
    const ds = makeDataSourceMock([
      {
        id: INV_ID,
        host: "clickhouse-1",
        type: "clickhouse",
        metadata: { agent_instance_id: "agent-xyz" },
      },
    ]);
    const router = new DbUniversalMetricRouter(makeClickhouseMock(), ds);
    const rows = await routeAndCollect(router, [
      rec({ "db.instance.id": "agent-xyz" }),
    ]);
    expect(rows[0].instance_id).toBe(INV_ID);
  });

  it("falls back to the raw id (String) when nothing matches", async () => {
    const ds = makeDataSourceMock([
      { id: INV_ID, host: "clickhouse-1", type: "clickhouse", metadata: {} },
    ]);
    const router = new DbUniversalMetricRouter(makeClickhouseMock(), ds);
    const rows = await routeAndCollect(router, [
      rec({ "net.host.name": "totally-unknown-host" }),
    ]);
    // No match → String fallback returns the raw host as-is.
    expect(rows[0].instance_id).toBe("totally-unknown-host");
  });

  it("rejects records without organization_id", async () => {
    const ds = makeDataSourceMock([
      { id: INV_ID, host: "clickhouse-1", type: "clickhouse", metadata: {} },
    ]);
    const router = new DbUniversalMetricRouter(makeClickhouseMock(), ds);
    await (router as any).refreshInventoryMap();
    const split = router.splitBatch([
      { ...rec({ "net.host.name": "clickhouse-1" }), organization_id: "" },
    ]);
    expect(split.dbMetrics.size).toBe(0);
    expect(split.rejectedCount).toBe(1);
  });

  it("never resolves a record onto another organization's instance", async () => {
    const ds = makeDataSourceMock([
      {
        id: INV_ID,
        host: "clickhouse-1",
        type: "clickhouse",
        metadata: { agent_instance_id: "agent-xyz" },
      },
    ]);
    const router = new DbUniversalMetricRouter(makeClickhouseMock(), ds);
    const foreign = (attrs: Attrs) => ({ ...rec(attrs), organization_id: "org-2" });
    const rows = await routeAndCollect(router, [
      foreign({ "net.host.name": "clickhouse-1" }),
      foreign({ "db.instance.id": "agent-xyz" }),
      foreign({ "db.instance.id": INV_ID }),
    ]);

    expect(rows[0].instance_id).not.toBe(INV_ID);
    expect(rows[1].instance_id).not.toBe(INV_ID);
    // Only the inventory SELECT ran: no status UPDATE on org-1's instance.
    expect(ds.query).toHaveBeenCalledTimes(1);
  });
});
