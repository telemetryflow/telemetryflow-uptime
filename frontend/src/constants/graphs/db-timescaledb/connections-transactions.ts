import type { GraphDefinition } from "../types";

const VIEW = "db-monitoring/timescaledb/TimescaledbInstanceDetailView.vue";
const DS = "db_timescaledb_metrics";

export const DBM_TIMESCALEDB_CONNECTIONS_TRANSACTIONS_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Connections & Transactions (DBM10501–DBM10506)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10501",
    module: "DBM",
    title: "Connection States",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "connections",
    description: "Active, idle, idle-in-transaction, and total connection counts",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-connections-states",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.connections.active", legend: "Active" },
      { dialect: "tfql", expression: "db.timescaledb.connections.idle", legend: "Idle" },
      { dialect: "tfql", expression: "db.timescaledb.connections.idle_in_transaction", legend: "Idle in Xact" },
      { dialect: "tfql", expression: "db.timescaledb.connections.total", legend: "Total" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10502",
    module: "DBM",
    title: "Connection Utilization",
    component: "RegistryGraphPanel",
    chartType: "gauge",
    signalType: "metrics",
    unit: "percent",
    description: "Active connections as percentage of total",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-connections-gauge",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.connections.active / db.timescaledb.connections.total * 100", legend: "Utilization %" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10503",
    module: "DBM",
    title: "Transaction Rate",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "txns/s",
    description: "Commit and rollback rates over time",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-txn-rate",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.timescaledb.transactions.commits[1m])", legend: "Commits/s" },
      { dialect: "tfql", expression: "rate(db.timescaledb.transactions.rollbacks[1m])", legend: "Rollbacks/s" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10504",
    module: "DBM",
    title: "Transaction Commit Ratio",
    component: "RegistryGraphPanel",
    chartType: "gauge",
    signalType: "metrics",
    unit: "percent",
    description: "Percentage of transactions that commit successfully",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-txn-commit-ratio",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.timescaledb.transactions.commits[5m]) / (rate(db.timescaledb.transactions.commits[5m]) + rate(db.timescaledb.transactions.rollbacks[5m])) * 100", legend: "Commit Ratio" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10505",
    module: "DBM",
    title: "Rollback Rate",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "txns/s",
    description: "Rollback rate trend (spikes indicate errors or deadlocks)",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-rollback-rate",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.timescaledb.transactions.rollbacks[1m])", legend: "Rollbacks/s" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10506",
    module: "DBM",
    title: "Active vs Idle Connections",
    component: "RegistryGraphPanel",
    chartType: "stacked-area",
    signalType: "metrics",
    unit: "connections",
    description: "Stacked connection state distribution over time",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-connections-stacked",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.connections.active", legend: "Active" },
      { dialect: "tfql", expression: "db.timescaledb.connections.idle", legend: "Idle" },
      { dialect: "tfql", expression: "db.timescaledb.connections.idle_in_transaction", legend: "Idle in Xact" },
    ],
    toggleable: true,
  },

];
