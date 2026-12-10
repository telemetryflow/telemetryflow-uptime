import type { GraphDefinition } from "../types";

export const DBM_MYSQL_INNODB_DETAIL_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // InnoDB Detail (DBM10013–DBM10020)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10013",
    module: "DBM",
    title: "InnoDB Buffer Pool Bytes",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "Buffer pool data and dirty bytes over time",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/overview.vue",
    position: "mysql-buffer-pool-bytes",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.innodb.buffer_pool.bytes.data", legend: "Data" },
      { dialect: "tfql", expression: "db.mysql.innodb.buffer_pool.bytes.dirty", legend: "Dirty" },
      { dialect: "tfql", expression: "db.mysql.innodb.buffer_pool.size", legend: "Total Size" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10014",
    module: "DBM",
    title: "InnoDB Concurrency",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "queries",
    description: "Queries inside InnoDB and in queue (high queue = contention)",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/overview.vue",
    position: "mysql-innodb-concurrency",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.innodb.queries_inside_innodb", legend: "Inside InnoDB" },
      { dialect: "tfql", expression: "db.mysql.innodb.queries_in_queue", legend: "In Queue" },
      { dialect: "tfql", expression: "db.mysql.innodb.read_views", legend: "Read Views" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10015",
    module: "DBM",
    title: "Handler Operations",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ops/s",
    description: "Handler read_key, read_rnd_next, and write operations",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/overview.vue",
    position: "mysql-handler",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.handler.read_key", legend: "Read Key" },
      { dialect: "tfql", expression: "db.mysql.handler.read_rnd_next", legend: "Read Rnd Next" },
      { dialect: "tfql", expression: "db.mysql.handler.write", legend: "Write" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10016",
    module: "DBM",
    title: "Sort Operations",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ops/s",
    description: "Sort operations: range, scan, rows, and merge passes",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/overview.vue",
    position: "mysql-sort",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.sort.range", legend: "Range" },
      { dialect: "tfql", expression: "db.mysql.sort.scan", legend: "Scan" },
      { dialect: "tfql", expression: "db.mysql.sort.rows", legend: "Rows" },
      { dialect: "tfql", expression: "db.mysql.sort.merge_passes", legend: "Merge Passes" },
    ],
    toggleable: true,
  },

  // ═══════════════════════════════════════════════════════════════
  // MariaDB Aria Storage Engine (DBM10042)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10042",
    module: "DBM",
    title: "Aria Page Cache",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ops/s",
    description: "MariaDB Aria storage engine page cache reads, writes, and hit rate over time",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/aria-engine.vue",
    position: "mysql-aria-pagecache",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mariadb.aria.pagecache.reads", legend: "Page Cache Reads" },
      { dialect: "tfql", expression: "db.mariadb.aria.pagecache.writes", legend: "Page Cache Writes" },
      { dialect: "tfql", expression: "db.mariadb.aria.pagecache.hit_ratio", legend: "Hit Ratio %" },
    ],
    toggleable: true,
  },

];
