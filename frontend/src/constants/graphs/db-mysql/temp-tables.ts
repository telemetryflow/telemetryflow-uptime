import type { GraphDefinition } from "../types";

export const DBM_MYSQL_TEMP_TABLES_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Temp Tables, Table Cache, Binlog (DBM10025–DBM10028)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10025",
    module: "DBM",
    title: "Temp Tables",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "tables/s",
    description: "Memory vs disk temp table creation rate and disk ratio",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/overview.vue",
    position: "mysql-temp-tables",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.tmp_tables.memory", legend: "Memory" },
      { dialect: "tfql", expression: "db.mysql.tmp_tables.disk", legend: "Disk" },
      { dialect: "tfql", expression: "db.mysql.tmp_tables.disk_ratio", legend: "Disk Ratio %" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10026",
    module: "DBM",
    title: "Table Cache",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ops/s",
    description: "Table cache hits vs misses and open tables",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/overview.vue",
    position: "mysql-table-cache",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.table_cache.hits", legend: "Hits" },
      { dialect: "tfql", expression: "db.mysql.table_cache.misses", legend: "Misses" },
      { dialect: "tfql", expression: "db.mysql.open_tables", legend: "Open Tables" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10027",
    module: "DBM",
    title: "Binlog Cache",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Binlog cache use vs disk use (high disk use = increase binlog_cache_size)",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/overview.vue",
    position: "mysql-binlog-cache",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.binlog.cache_use", legend: "Cache Use" },
      { dialect: "tfql", expression: "db.mysql.binlog.cache_disk_use", legend: "Disk Use" },
    ],
    toggleable: true,
  },

];
