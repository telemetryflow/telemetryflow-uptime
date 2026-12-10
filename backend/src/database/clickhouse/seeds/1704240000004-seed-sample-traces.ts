import { ClickHouseClient } from "@clickhouse/client";
import { randomUUID } from "crypto";
import { DataSource } from "typeorm";
import { resolveSeedOrgId } from "@/database/shared/seed-tenancy";

export async function seed(
  client: ClickHouseClient,
  database: string,
): Promise<void> {
  // Mock/demo data only. In real mode (TELEMETRYFLOW_USE_MOCK=false and
  // SEED_DEMO_DATA=false) traces must come ONLY from real OTLP ingestion — never
  // from seeded samples. Skip so Traces shows real data (or nothing) in prod/demo.
  const useMock =
    (process.env.TELEMETRYFLOW_USE_MOCK || "false").toLowerCase() === "true" ||
    (process.env.SEED_DEMO_DATA || "false").toLowerCase() === "true";
  if (!useMock) {
    console.log("⏭️  Skipping sample traces (real mode: USE_MOCK=false, SEED_DEMO_DATA=false)");
    return;
  }
  console.log("🔍 Seeding sample traces...");

  const pgDataSource = new DataSource({
    type: "postgres",
    host: process.env.POSTGRES_HOST || "localhost",
    port: parseInt(process.env.POSTGRES_PORT || "5432"),
    username: process.env.POSTGRES_USERNAME || "postgres",
    password: process.env.POSTGRES_PASSWORD || "postgres",
    database: process.env.POSTGRES_DB || "telemetryflow_db",
  });

  await pgDataSource.initialize();

  const organization_id = await resolveSeedOrgId(pgDataSource);

  const [wsRow] = await pgDataSource.query(
    `SELECT workspace_id FROM workspaces WHERE code = 'TELEMETRYFLOW-Workspace' LIMIT 1`,
  ).catch(() => [null]);
  const [tenantRow] = await pgDataSource.query(
    `SELECT tenant_id FROM tenants WHERE code = 'TELEMETRYFLOW' LIMIT 1`,
  ).catch(() => [null]);

  await pgDataSource.destroy();

  const workspace_id = wsRow?.workspace_id || "a0000000-0000-0000-0000-000000000002";
  const tenant_id   = tenantRow?.tenant_id || "a0000000-0000-0000-0000-000000000003";

  const now = Date.now();
  const traces = [];

  for (let i = 0; i < 10; i++) {
    const traceId   = randomUUID().replace(/-/g, "");
    const timestamp = new Date(now - i * 5 * 60 * 1000);
    const isError   = i % 5 === 0;

    const rootSpanId = randomUUID().replace(/-/g, "").substring(0, 16);
    traces.push({
      timestamp:          timestamp.toISOString().replace("T", " ").replace("Z", ""),
      trace_id:           traceId,
      span_id:            rootSpanId,
      parent_span_id:     "",
      span_name:          "GET /api/users",
      span_kind:          "SERVER",
      service_name:       "telemetryflow-platform",
      status_code:        isError ? "ERROR" : "OK",
      status_message:     isError ? "Internal Server Error" : "",
      duration_ns:        Math.floor((100 + Math.random() * 400) * 1000000),
      organization_id,
      workspace_id,
      tenant_id,
      resource_attributes: "{}",
      span_attributes:     "{}",
      events:              "",
      links:               "",
    });

    const dbSpanId = randomUUID().replace(/-/g, "").substring(0, 16);
    traces.push({
      timestamp:          new Date(timestamp.getTime() + 10).toISOString().replace("T", " ").replace("Z", ""),
      trace_id:           traceId,
      span_id:            dbSpanId,
      parent_span_id:     rootSpanId,
      span_name:          "SELECT users",
      span_kind:          "CLIENT",
      service_name:       "telemetryflow-platform",
      status_code:        isError ? "ERROR" : "OK",
      status_message:     isError ? "Connection timeout" : "",
      duration_ns:        Math.floor((20 + Math.random() * 80) * 1000000),
      organization_id,
      workspace_id,
      tenant_id,
      resource_attributes: "{}",
      span_attributes:     "{}",
      events:              "",
      links:               "",
    });

    const cacheSpanId = randomUUID().replace(/-/g, "").substring(0, 16);
    traces.push({
      timestamp:          new Date(timestamp.getTime() + 5).toISOString().replace("T", " ").replace("Z", ""),
      trace_id:           traceId,
      span_id:            cacheSpanId,
      parent_span_id:     rootSpanId,
      span_name:          "cache.get",
      span_kind:          "CLIENT",
      service_name:       "telemetryflow-platform",
      status_code:        "OK",
      status_message:     "",
      duration_ns:        Math.floor((1 + Math.random() * 5) * 1000000),
      organization_id,
      workspace_id,
      tenant_id,
      resource_attributes: "{}",
      span_attributes:     "{}",
      events:              "",
      links:               "",
    });
  }

  await client.insert({
    table: `${database}.traces`,
    values: traces,
    format: "JSONEachRow",
  });

  console.log(
    `   ✅ Seeded ${traces.length} sample traces (${Math.floor(traces.length / 3)} complete traces) for org ${organization_id}`,
  );
}
