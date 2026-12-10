import type { GraphDefinition } from "../types";

const VIEW = "db-monitoring/timescaledb/TimescaledbInstanceDetailView.vue";
const DS = "db_timescaledb_metrics";

export const DBM_TIMESCALEDB_DATA_NODES_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Data Nodes — Distributed (DBM10550–DBM10554)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10550",
    module: "DBM",
    title: "Data Node Availability",
    component: "RegistryGraphPanel",
    chartType: "stat",
    signalType: "metrics",
    unit: "nodes",
    description: "Available vs total data nodes in distributed setup",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-datanodes-availability",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.datanodes.available", legend: "Available" },
      { dialect: "tfql", expression: "db.timescaledb.datanodes.total", legend: "Total" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10551",
    module: "DBM",
    title: "Data Node Status",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "status",
    description: "Per-node availability status over time (1 = available, 0 = unavailable)",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-datanodes-status",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.datanode.is_available", legendFormat: "{{node}}", seriesKey: "node" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10552",
    module: "DBM",
    title: "Data Node Health",
    component: "RegistryGraphPanel",
    chartType: "gauge",
    signalType: "metrics",
    unit: "percent",
    description: "Percentage of data nodes that are available",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-datanodes-health-gauge",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.datanodes.available / db.timescaledb.datanodes.total * 100", legend: "Health %" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10553",
    module: "DBM",
    title: "Data Node Availability Trend",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "nodes",
    description: "Available data nodes over time (drops = node failures)",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-datanodes-trend",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.datanodes.available", legend: "Available Nodes" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10554",
    module: "DBM",
    title: "Distributed Setup Summary",
    component: "RegistryGraphPanel",
    chartType: "donut",
    signalType: "metrics",
    unit: "nodes",
    description: "Available vs unavailable data nodes",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-datanodes-donut",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.datanodes.available", legend: "Available" },
      { dialect: "tfql", expression: "db.timescaledb.datanodes.total - db.timescaledb.datanodes.available", legend: "Unavailable" },
    ],
    toggleable: true,
  },

];
