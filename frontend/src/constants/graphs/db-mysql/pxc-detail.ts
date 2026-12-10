import type { GraphDefinition } from "../types";

export const DBM_MYSQL_PXC_DETAIL_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // PXC Detail (DBM10029–DBM10031)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10029",
    module: "DBM",
    title: "PXC Write & Replication Throughput",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes/s",
    description: "PXC write throughput and replication throughput",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/replication.vue",
    position: "mysql-pxc-throughput",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.pxc.write_throughput", legend: "Write" },
      { dialect: "tfql", expression: "db.mysql.pxc.replication_throughput", legend: "Replication" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10030",
    module: "DBM",
    title: "PXC Certification & Flow Control",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "percent",
    description: "PXC certification efficiency and flow control impact",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/replication.vue",
    position: "mysql-pxc-cert",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.pxc.certification_efficiency", legend: "Cert Efficiency %" },
      { dialect: "tfql", expression: "db.mysql.pxc.flow_control_impact", legend: "FC Impact %" },
      { dialect: "tfql", expression: "db.mysql.pxc.cluster_health", legend: "Cluster Health" },
    ],
    toggleable: true,
  },

];
