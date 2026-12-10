import type { GraphDefinition } from "../types";

export const DBM_MYSQL_QUERY_ANALYTICS_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Query Analytics & Response Time (DBM10021–DBM10028)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10021",
    module: "DBM",
    title: "Query Response Time Percentiles",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "us",
    description: "P50, P95, P99 query response times",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/query-analytics.vue",
    position: "mysql-response-percentiles",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.query_response_time.p50", legend: "P50" },
      { dialect: "tfql", expression: "db.mysql.query_response_time.p95", legend: "P95" },
      { dialect: "tfql", expression: "db.mysql.query_response_time.p99", legend: "P99" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10022",
    module: "DBM",
    title: "Query Response Distribution",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "percent",
    description: "Percentage of queries below 1ms vs above 100ms",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/query-analytics.vue",
    position: "mysql-response-dist",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.query_response_time.pct_below_1ms", legend: "< 1ms" },
      { dialect: "tfql", expression: "db.mysql.query_response_time.pct_above_100ms", legend: "> 100ms" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10023",
    module: "DBM",
    title: "Top Query Stats",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ops/s",
    description: "Query calls, rows examined, rows sent, and total time",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/query-analytics.vue",
    position: "mysql-top-query-stats",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.query.calls", legend: "Calls" },
      { dialect: "tfql", expression: "db.mysql.query.rows_examined", legend: "Rows Examined" },
      { dialect: "tfql", expression: "db.mysql.query.rows_sent", legend: "Rows Sent" },
      { dialect: "tfql", expression: "db.mysql.query.total_time_us", legend: "Total Time (us)" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10024",
    module: "DBM",
    title: "Query Problem Indicators",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ops/s",
    description: "Full table scans, full joins, filesorts, and tmp tables/disk tables",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/query-analytics.vue",
    position: "mysql-query-problems",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.query.full_scan", legend: "Full Scans" },
      { dialect: "tfql", expression: "db.mysql.query.full_join", legend: "Full Joins" },
      { dialect: "tfql", expression: "db.mysql.query.filesort", legend: "Filesorts" },
      { dialect: "tfql", expression: "db.mysql.query.tmp_tables", legend: "Tmp Tables" },
      { dialect: "tfql", expression: "db.mysql.query.tmp_disk_tables", legend: "Tmp Disk Tables" },
    ],
    toggleable: true,
  },

  // ═══════════════════════════════════════════════════════════════
  // MySQL/MariaDB Query Cache (DBM10041)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10041",
    module: "DBM",
    title: "Query Cache Hit Ratio",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "percent",
    description: "MySQL/MariaDB query cache hit ratio, memory usage, and fragmentation over time",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/query-cache.vue",
    position: "mysql-query-cache",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.query_cache.hit_ratio", legend: "Hit Ratio %" },
      { dialect: "tfql", expression: "db.mysql.query_cache.memory_utilization", legend: "Memory Utilization %" },
      { dialect: "tfql", expression: "db.mysql.query_cache.fragmentation", legend: "Fragmentation %" },
    ],
    toggleable: true,
  },

];
