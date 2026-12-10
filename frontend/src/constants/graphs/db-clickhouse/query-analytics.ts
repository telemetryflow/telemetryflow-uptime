import type { GraphDefinition } from "../types";

export const DBM_CLICKHOUSE_QUERY_ANALYTICS_GRAPHS: GraphDefinition[] = [
  // ─────────────────────────────────────────────────────
  // Extended metrics (DBM10401+)
  // ─────────────────────────────────────────────────────

  // ── Query Analytics ──────────────────────────────────

  {
    graphId: "DBM10401",
    module: "DBM",
    title: "Query Error Rate",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "errors/s",
    description: "Rate of query errors over time",
    dataSource: "db_clickhouse_metrics",
    view: "db-monitoring/clickhouse/ClickHouseQueryAnalyticsView.vue",
    position: "ch-query-errors",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.clickhouse.query_log.errors[5m])", legend: "Errors/s", legendFormat: "{{query_kind}}" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10402",
    module: "DBM",
    title: "Query Duration Stats",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms",
    description: "Average and maximum query duration over time",
    dataSource: "db_clickhouse_metrics",
    view: "db-monitoring/clickhouse/ClickHouseQueryAnalyticsView.vue",
    position: "ch-query-duration-stats",
    defaultQueries: [
      { dialect: "tfql", expression: "db.clickhouse.query_log.duration_ms_avg", legend: "Avg", legendFormat: "{{query_kind}} avg" },
      { dialect: "tfql", expression: "db.clickhouse.query_log.duration_ms_max", legend: "Max", legendFormat: "{{query_kind}} max" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10403",
    module: "DBM",
    title: "Query Total Duration",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms",
    description: "Cumulative query execution time rate",
    dataSource: "db_clickhouse_metrics",
    view: "db-monitoring/clickhouse/ClickHouseQueryAnalyticsView.vue",
    position: "ch-query-duration-total",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.clickhouse.query_log.duration_ms_total[5m])", legend: "Duration/s", legendFormat: "{{query_kind}}" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10404",
    module: "DBM",
    title: "Query Memory Consumption",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "Total memory consumed by queries over time",
    dataSource: "db_clickhouse_metrics",
    view: "db-monitoring/clickhouse/ClickHouseQueryAnalyticsView.vue",
    position: "ch-query-memory",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.clickhouse.query_log.memory_usage_total[5m])", legend: "Memory/s", legendFormat: "{{query_kind}}" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10405",
    module: "DBM",
    title: "Query Bytes Scanned",
    component: "RegistryGraphPanel",
    chartType: "stacked-area",
    signalType: "metrics",
    unit: "bytes/s",
    description: "Rate of bytes read by queries",
    dataSource: "db_clickhouse_metrics",
    view: "db-monitoring/clickhouse/ClickHouseQueryAnalyticsView.vue",
    position: "ch-query-bytes-scanned",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.clickhouse.query_log.read_bytes_total[5m])", legend: "Bytes/s", legendFormat: "{{query_kind}}" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10406",
    module: "DBM",
    title: "Query Rows Scanned",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "rows/s",
    description: "Rate of rows read by queries",
    dataSource: "db_clickhouse_metrics",
    view: "db-monitoring/clickhouse/ClickHouseQueryAnalyticsView.vue",
    position: "ch-query-rows-scanned",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.clickhouse.query_log.read_rows_total[5m])", legend: "Rows/s", legendFormat: "{{query_kind}}" },
    ],
    toggleable: true,
  },
];
