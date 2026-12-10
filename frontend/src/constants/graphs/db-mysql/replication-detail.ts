import type { GraphDefinition } from "../types";

export const DBM_MYSQL_REPLICATION_DETAIL_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Replication Detail (DBM10017–DBM10022)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10017",
    module: "DBM",
    title: "Replication Status",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "status",
    description: "IO and SQL thread running status (1=running, 0=stopped)",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/replication.vue",
    position: "mysql-repl-status",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.replication.io_running", legend: "IO Running" },
      { dialect: "tfql", expression: "db.mysql.replication.sql_running", legend: "SQL Running" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10018",
    module: "DBM",
    title: "Replication Relay Log",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "Relay log space usage and retried transactions",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/replication.vue",
    position: "mysql-repl-relay",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.replication.relay_log_space", legend: "Relay Log Space" },
      { dialect: "tfql", expression: "db.mysql.replication.retried_transactions", legend: "Retried Transactions" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10019",
    module: "DBM",
    title: "Galera Cluster Status",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "status",
    description: "Galera cluster size, connected, ready, and local state",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/replication.vue",
    position: "mysql-galera-status",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.galera.cluster_size", legend: "Cluster Size" },
      { dialect: "tfql", expression: "db.mysql.galera.connected", legend: "Connected" },
      { dialect: "tfql", expression: "db.mysql.galera.ready", legend: "Ready" },
      { dialect: "tfql", expression: "db.mysql.galera.cluster_status", legend: "Cluster Status" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10020",
    module: "DBM",
    title: "Galera Flow Control",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "Galera send/recv queue averages and flow control paused",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/replication.vue",
    position: "mysql-galera-flow",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.galera.flow_control_paused", legend: "FC Paused" },
      { dialect: "tfql", expression: "db.mysql.galera.recv_queue_avg", legend: "Recv Queue Avg" },
      { dialect: "tfql", expression: "db.mysql.galera.send_queue_avg", legend: "Send Queue Avg" },
    ],
    toggleable: true,
  },

  // ═══════════════════════════════════════════════════════════════
  // MySQL/MariaDB Multi-Source Replication (DBM10043)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10043",
    module: "DBM",
    title: "Multi-Source Replication Lag",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "seconds",
    description: "MySQL/MariaDB multi-source replication per-channel lag, IO thread state, and SQL thread state over time",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/multi-source-replication.vue",
    position: "mysql-multisource-repl",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.replication.seconds_behind_master", legend: "Seconds Behind Master" },
      { dialect: "tfql", expression: "db.mysql.replication.io_running", legend: "IO Thread Running" },
      { dialect: "tfql", expression: "db.mysql.replication.sql_running", legend: "SQL Thread Running" },
    ],
    toggleable: true,
  },

];
