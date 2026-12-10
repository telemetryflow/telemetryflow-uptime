/**
 * Shared DB metric schema map for telemetry queries.
 *
 * Different DB/cache/queue monitoring tables use different column names for
 * value, labels, instance, time, and metric name. This module centralises
 * the schema descriptors so both TelemetryGraphService and the Metrics
 * Explorer controllers can build schema-aware ClickHouse queries.
 */

/** Per-table schema descriptor — column names differ across monitoring tables */
export interface DbMetricSchema {
  /** Column holding the numeric metric value */
  valueCol: string;
  /** Column holding labels/dimensions (Map type enables key indexing). "" = no label column. */
  labelCol: string;
  /** Column identifying the monitored instance */
  instanceCol: string;
  /** ClickHouse param type for the instance column */
  instanceType: "UUID" | "String";
  /** Column holding the timestamp */
  timeCol: string;
  /** Column holding the metric name */
  metricNameCol: string;
}

/**
 * Schema map for every DB/cache/queue monitoring table.
 *
 * Cache tables (redis, memcache, valkey) and queue tables (kafka, confluent_kafka,
 * rabbitmq) store `labels` as a plain String (JSON), NOT Map(String, String).
 * Map indexing (`labels['key']`) does not work on String columns, so `labelCol`
 * is set to "" for those tables — label filtering is skipped.
 *
 * NATS tables (core, jetstream) store `labels` as Map(String, String), enabling
 * map-indexed label filtering.
 */
export const DB_TABLE_SCHEMA: Record<string, DbMetricSchema> = {
  // ─── Database monitoring ──────────────────────────────────────────
  db_postgresql_metrics: { valueCol: "value", labelCol: "labels", instanceCol: "instance_id", instanceType: "UUID", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_mysql_metrics: { valueCol: "metric_value", labelCol: "", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_mongodb_metrics: { valueCol: "metric_value", labelCol: "labels", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_mongodb_atlas_metrics: { valueCol: "measurement_value", labelCol: "labels", instanceCol: "cluster_name", instanceType: "String", timeCol: "timestamp", metricNameCol: "measurement_name" },
  db_clickhouse_metrics: { valueCol: "metric_value", labelCol: "", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_cockroachdb_metrics: { valueCol: "metric_value", labelCol: "labels", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_timescaledb_metrics: { valueCol: "metric_value", labelCol: "", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_mssql_metrics: { valueCol: "value", labelCol: "labels", instanceCol: "instance_id", instanceType: "UUID", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_sqlite3_metrics: { valueCol: "metric_value", labelCol: "labels", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_rds_mysql_metrics: { valueCol: "value", labelCol: "dimensions", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_rds_postgresql_metrics: { valueCol: "value", labelCol: "dimensions", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_aurora_metrics: { valueCol: "value", labelCol: "dimensions", instanceCol: "cluster_identifier", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_dynamodb_metrics: { valueCol: "metric_value", labelCol: "dimensions", instanceCol: "instance_id", instanceType: "UUID", timeCol: "collected_at", metricNameCol: "metric_name" },

  // ─── Cache monitoring (labels = String, no map indexing) ──────────
  db_redis_metrics: { valueCol: "value", labelCol: "", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_memcache_metrics: { valueCol: "value", labelCol: "", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_valkey_metrics: { valueCol: "value", labelCol: "", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },

  // ─── Queue monitoring (labels = String, no map indexing) ──────────
  db_kafka_metrics: { valueCol: "value", labelCol: "", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_confluent_kafka_metrics: { valueCol: "value", labelCol: "", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_rabbitmq_metrics: { valueCol: "value", labelCol: "", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },

  // ─── NATS monitoring (labels = Map(String, String), map indexing OK) ──
  db_nats_core_metrics: { valueCol: "value", labelCol: "labels", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
  db_nats_jetstream_metrics: { valueCol: "value", labelCol: "labels", instanceCol: "instance_id", instanceType: "String", timeCol: "timestamp", metricNameCol: "metric_name" },
};

/**
 * Ordered [prefix, table] pairs for routing metric names to base tables.
 * More specific prefixes (e.g. `db.nats.js_`) must come before less specific
 * ones (e.g. `db.nats.`) so the first match wins.
 */
export const DB_METRIC_PREFIX_MAP: Array<[string, string]> = [
  ["db.postgresql.", "db_postgresql_metrics"],
  ["db.mysql.", "db_mysql_metrics"],
  ["db.mongodb.", "db_mongodb_metrics"],
  ["mongodb.atlas.", "db_mongodb_atlas_metrics"],
  ["db.clickhouse.", "db_clickhouse_metrics"],
  ["db.cockroachdb.", "db_cockroachdb_metrics"],
  ["db.timescaledb.", "db_timescaledb_metrics"],
  ["db.mssql.", "db_mssql_metrics"],
  ["db.sqlite3.", "db_sqlite3_metrics"],
  ["db.dynamodb.", "db_dynamodb_metrics"],
  ["rds.", "db_rds_mysql_metrics"],
  ["aurora.", "db_aurora_metrics"],
  // Cache
  ["db.redis.", "db_redis_metrics"],
  ["db.memcache.", "db_memcache_metrics"],
  ["db.valkey.", "db_valkey_metrics"],
  // Queue
  ["db.kafka.", "db_kafka_metrics"],
  ["db.confluent_kafka.", "db_confluent_kafka_metrics"],
  ["db.rabbitmq.", "db_rabbitmq_metrics"],
  // NATS — jetstream prefix MUST come before core prefix
  ["db.nats.js_", "db_nats_jetstream_metrics"],
  ["db.nats.", "db_nats_core_metrics"],
];

/**
 * Resolve the base table name from a metric name prefix.
 * Falls back to "metrics" (generic OTLP table) or "kubernetes_metrics" for k8s.* metrics.
 */
export function resolveMetricBaseTable(
  metricName?: string,
  metricNames?: string[],
): string {
  const name = metricName ?? metricNames?.[0] ?? "";
  if (name.startsWith("k8s.")) return "kubernetes_metrics";
  for (const [prefix, table] of DB_METRIC_PREFIX_MAP) {
    if (name.startsWith(prefix)) return table;
  }
  return "metrics";
}

/** Check whether a (short) table name is a DB/cache/queue monitoring table. */
export function isDbMetricsTable(table: string): boolean {
  return DB_METRIC_PREFIX_MAP.some(([, t]) => t === table);
}

/**
 * Extract the short (unqualified) table name from a fully-qualified reference.
 * e.g. "telemetryflow_db.db_redis_metrics" → "db_redis_metrics"
 */
export function shortTableName(qualifiedTable: string): string {
  const dot = qualifiedTable.lastIndexOf(".");
  return dot >= 0 ? qualifiedTable.slice(dot + 1) : qualifiedTable;
}

/**
 * Look up the DB metric schema for a table.
 * Accepts either a short name ("db_redis_metrics") or a qualified name
 * ("telemetryflow_db.db_redis_metrics").
 * Returns null if the table is not a DB/cache/queue monitoring table.
 */
export function getDbSchemaForTable(table: string): DbMetricSchema | null {
  const short = shortTableName(table);
  return DB_TABLE_SCHEMA[short] ?? null;
}
