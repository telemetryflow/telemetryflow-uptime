/**
 * Seed: sample exemplars derived from existing spans.
 *
 * Exemplars in OpenTelemetry are metric data points that embed a trace_id +
 * span_id from the active span at measurement time. This seed backfills the
 * exemplars table by sampling real spans so the platform shows correlated data
 * even before the agent/SDK sends native exemplar-annotated metrics.
 */

import { ClickHouseClient } from "@clickhouse/client";
import { createHash } from "crypto";
import { DataSource } from "typeorm";
import { resolveSeedOrgId } from "@/database/shared/seed-tenancy";

function exemplarId(traceId: string, spanId: string, metricName: string, ts: string): string {
  return createHash("sha256")
    .update(`${traceId}:${spanId}:${metricName}:${ts}`)
    .digest("hex")
    .slice(0, 24);
}

/** Map span name → synthetic metric name */
function toMetricName(spanName: string): string {
  const n = spanName.toLowerCase();
  if (n.includes("database") || n.includes("query") || n.includes("sql") || n.includes("db")) {
    return "database_query_duration_seconds";
  }
  if (n.includes("grpc")) return "grpc_server_handling_seconds";
  if (n.includes("cache") || n.includes("redis")) return "cache_operation_duration_seconds";
  if (n.includes("queue") || n.includes("kafka") || n.includes("rabbitmq")) return "queue_processing_duration_seconds";
  if (n.includes("http") || n.includes("get") || n.includes("post") || n.includes("put") || n.includes("delete")) {
    return "http_request_duration_seconds";
  }
  return "http_request_duration_seconds";
}

export async function seed(
  client: ClickHouseClient,
  database: string,
): Promise<void> {
  console.log("🔗 Seeding exemplars derived from existing spans...");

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

  const [wsRow] = await pgDataSource
    .query(`SELECT workspace_id FROM workspaces WHERE code = 'TELEMETRYFLOW-Workspace' LIMIT 1`)
    .catch(() => [null]);
  const [tenantRow] = await pgDataSource
    .query(`SELECT tenant_id FROM tenants WHERE code = 'TELEMETRYFLOW' LIMIT 1`)
    .catch(() => [null]);

  await pgDataSource.destroy();

  const workspace_id = wsRow?.workspace_id || "a0000000-0000-0000-0000-000000000002";
  const tenant_id   = tenantRow?.tenant_id || "a0000000-0000-0000-0000-000000000003";

  // Sample up to 100 spans from the existing spans table
  const spansResult = await client.query({
    query: `
      SELECT
        trace_id,
        span_id,
        span_name,
        service_name,
        duration_ns,
        timestamp
      FROM ${database}.traces
      WHERE organization_id = {orgId:String}
        AND trace_id != ''
        AND span_id  != ''
      ORDER BY timestamp DESC
      LIMIT 100
    `,
    query_params: { orgId: organization_id },
    format: "JSONEachRow",
  });

  const spans = (await spansResult.json()) as Array<{
    trace_id: string;
    span_id: string;
    span_name: string;
    service_name: string;
    duration_ns: number;
    timestamp: string;
  }>;

  if (spans.length === 0) {
    console.log("⚠️  No traces found — ingest/seed traces first, then re-run this seed.");
    return;
  }

  const records = spans.map((span) => {
    const metric_name = toMetricName(span.span_name);
    // Convert duration_ns → seconds
    const value = parseFloat((Number(span.duration_ns) / 1e9).toFixed(6));
    const labels: Record<string, string> = {
      service_name: span.service_name || "",
    };

    return {
      timestamp: span.timestamp,
      metric_name,
      value,
      trace_id: span.trace_id,
      span_id: span.span_id,
      labels: JSON.stringify(labels),
      filtered_labels: JSON.stringify({ service_name: span.service_name || "" }),
      service_name: span.service_name || "",
      organization_id,
      workspace_id,
      tenant_id,
    };
  });

  await client.insert({
    table: `${database}.exemplars`,
    values: records,
    format: "JSONEachRow",
  });

  console.log(`✅ Seeded ${records.length} exemplars derived from spans`);
}
