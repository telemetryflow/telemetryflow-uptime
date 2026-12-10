/**
 * database generator — central inventory registration + QAN digests +
 * per-engine metrics with realistic DB shapes:
 *  - instances register into `database_instances` with the full business key
 *    (organization_id, host, port, database_name, type) as conflict target
 *  - query digest stats follow power-law behaviour: a few hot digests take
 *    most calls; slow outliers dominate total_time
 *  - engine metric shapes: connections saw-tooth, cache hit ratio ~99%,
 *    replication lag near-zero with spikes during incidents
 */
import {
  clamp,
  gauss,
  hexString,
  incidentAt,
  iso,
  pick,
  randInt,
  type FakerContext,
  uuid,
} from "./context";

export const DB_ENGINES = [
  { type: "postgresql", port: 5432, metricsTable: "db_postgresql_metrics", queriesTable: "db_postgresql_queries", prefix: "db.postgresql" },
  { type: "mysql", port: 3306, metricsTable: "db_mysql_metrics", queriesTable: "db_mysql_queries", prefix: "db.mysql" },
  { type: "clickhouse", port: 8123, metricsTable: "db_clickhouse_metrics", queriesTable: "db_clickhouse_queries", prefix: "db.clickhouse" },
] as const;

export interface DbInstanceRow {
  id: string;
  organization_id: string;
  name: string;
  display_name: string;
  type: string;
  host: string;
  port: number;
  status: string;
  database_name: string;
  last_seen_at: string;
  tags: string;
}

export interface QanRow {
  timestamp: string;
  organization_id: string;
  instance_id: string;
  digest: string;
  digest_text: string;
  schema_name: string;
  calls: number;
  total_time_us: number;
  avg_time_us: number;
  max_time_us: number;
  rows_sent: number;
  rows_examined: number;
  no_index_used: boolean;
  tmp_disk_tables: number;
}

export interface DbMetricRow {
  timestamp: string;
  organization_id: string;
  instance_id: string;
  metric_name: string;
  value: number;
  labels: Record<string, string>;
}

export interface DatabaseBundle {
  instances: DbInstanceRow[];
  qan: QanRow[];
  metrics: DbMetricRow[];
  /** Which CH table each QAN row targets (engine-specific). */
  qanTables: string[];
  /** Which CH table each metric row targets (engine-specific). */
  metricTables: string[];
}

const QUERY_TEMPLATES = [
  "SELECT * FROM users WHERE email = $1",
  "SELECT count(*) FROM logs WHERE timestamp > $1",
  "UPDATE sessions SET expires_at = $1 WHERE id = $2",
  "INSERT INTO audit_logs (id, action) VALUES ($1, $2)",
  "SELECT t.id, t.duration FROM traces t JOIN spans s ON s.trace_id = t.id WHERE t.timestamp > $1 LIMIT 100",
  "DELETE FROM expired_tokens WHERE expires_at < now()",
  "SELECT metric_name, avg(value) FROM metrics WHERE timestamp > $1 GROUP BY metric_name",
];

const ENGINE_METRICS: Record<string, { name: string; gen: (ctx: FakerContext, ts: number, incident: boolean) => number }[]> = {
  postgresql: [
    { name: "db.postgresql.connections", gen: (ctx, ts) => Math.round(clamp(gauss(ctx.rng, 42, 9), 5, 120)) },
    { name: "db.postgresql.cache_hit_ratio", gen: (ctx) => Math.round(clamp(gauss(ctx.rng, 99.1, 0.6), 90, 100) * 100) / 100 },
    { name: "db.postgresql.replication_lag_ms", gen: (ctx, _ts, inc) => Math.round(clamp(gauss(ctx.rng, inc ? 850 : 40, inc ? 500 : 30), 0, 5000)) },
    { name: "db.postgresql.deadlocks", gen: (ctx, _ts, inc) => (inc && ctx.rng() < 0.4 ? randInt(ctx.rng, 1, 5) : ctx.rng() < 0.02 ? 1 : 0) },
  ],
  mysql: [
    { name: "db.mysql.threads_connected", gen: (ctx) => Math.round(clamp(gauss(ctx.rng, 35, 8), 3, 100)) },
    { name: "db.mysql.slow_queries", gen: (ctx, _ts, inc) => (inc ? randInt(ctx.rng, 2, 30) : ctx.rng() < 0.25 ? randInt(ctx.rng, 1, 3) : 0) },
    { name: "db.mysql.innodb_buffer_hit_ratio", gen: (ctx) => Math.round(clamp(gauss(ctx.rng, 98.6, 0.8), 90, 100) * 100) / 100 },
  ],
  clickhouse: [
    { name: "db.clickhouse.query_duration_ms.p95", gen: (ctx, _ts, inc) => Math.round(clamp(gauss(ctx.rng, inc ? 950 : 210, inc ? 400 : 60), 10, 5000)) },
    { name: "db.clickhouse.merges_in_progress", gen: (ctx) => Math.round(clamp(gauss(ctx.rng, 4, 2), 0, 30)) },
    { name: "db.clickhouse.parts_over_insert_threshold", gen: (ctx, _ts, inc) => (inc && ctx.rng() < 0.5 ? 1 : 0) },
  ],
};

export function generateDatabase(ctx: FakerContext): DatabaseBundle {
  const instances: DbInstanceRow[] = [];
  const qan: QanRow[] = [];
  const metrics: DbMetricRow[] = [];
  const qanTables: string[] = [];
  const metricTables: string[] = [];

  const plans = [
    { name: "pg-primary", host: "localhost", port: 5432, type: "postgresql", service: "query-service" },
    { name: "pg-replica-1", host: "10.0.1.20", port: 5432, type: "postgresql", service: "query-service" },
    { name: "mysql-orders", host: "10.0.2.10", port: 3306, type: "mysql", service: "billing-api" },
    { name: "ch-analytics", host: "localhost", port: 8123, type: "clickhouse", service: "query-service" },
  ];

  for (const plan of plans) {
    const id = uuid(ctx.rng);
    instances.push({
      id,
      organization_id: ctx.orgId,
      name: plan.name,
      display_name: `${plan.type} (${plan.name})`,
      type: plan.type,
      host: plan.host,
      port: plan.port,
      status: "online",
      database_name: "telemetryflow_db",
      last_seen_at: iso(ctx.now),
      tags: JSON.stringify([{ key: "env", value: "production" }]),
    });

    // QAN — power-law: first 2 digests are hot (60% of calls)
    for (let q = 0; q < 8; q++) {
      const hot = q < 2;
      const calls = hot ? randInt(ctx.rng, 800, 2000) : randInt(ctx.rng, 5, 200);
      const avgUs = hot ? randInt(ctx.rng, 120, 2000) : randInt(ctx.rng, 800, 45000);
      qan.push({
        timestamp: iso(randInt(ctx.rng, ctx.from, ctx.now)),
        organization_id: ctx.orgId,
        instance_id: id,
        digest: hexString(ctx.rng, 16),
        digest_text: pick(ctx.rng, QUERY_TEMPLATES),
        schema_name: pick(ctx.rng, ["public", "iam", "telemetry"]),
        calls,
        total_time_us: avgUs * calls,
        avg_time_us: avgUs,
        max_time_us: Math.round(avgUs * (2 + ctx.rng() * 7)),
        rows_sent: randInt(ctx.rng, 0, hot ? 500 : 50000),
        rows_examined: randInt(ctx.rng, 10, 5e6),
        no_index_used: !hot && ctx.rng() < 0.15,
        tmp_disk_tables: ctx.rng() < 0.08 ? randInt(ctx.rng, 1, 20) : 0,
      });
      qanTables.push(DB_ENGINES.find((e) => e.type === plan.type)!.queriesTable);
    }

    // Metrics
    const defs = ENGINE_METRICS[plan.type] ?? [];
    for (const m of defs) {
      for (let b = 0; b < ctx.buckets; b++) {
        const ts = ctx.from + ((ctx.now - ctx.from) * b) / Math.max(ctx.buckets - 1, 1);
        const incident = incidentAt(ctx.incidents, plan.service, ts) !== null;
        metrics.push({
          timestamp: iso(ts),
          organization_id: ctx.orgId,
          instance_id: id,
          metric_name: m.name,
          value: m.gen(ctx, ts, incident),
          labels: { instance: id.slice(0, 8) },
        });
        metricTables.push(DB_ENGINES.find((e) => e.type === plan.type)!.metricsTable);
      }
    }
  }
  return { instances, qan, metrics, qanTables, metricTables };
}
