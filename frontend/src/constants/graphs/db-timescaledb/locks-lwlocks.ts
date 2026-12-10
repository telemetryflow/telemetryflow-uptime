import type { GraphDefinition } from "../types";

const VIEW = "db-monitoring/timescaledb/TimescaledbInstanceDetailView.vue";
const DS = "db_timescaledb_metrics";

export const DBM_TIMESCALEDB_LOCKS_LWLOCKS_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Locks & LWLocks (DBM10555–DBM10558)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10555",
    module: "DBM",
    title: "Waiting Locks",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "locks",
    description: "Number of sessions waiting for locks over time",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-locks-waiting",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.locks.waiting", legend: "Waiting Locks" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10556",
    module: "DBM",
    title: "Waiting LWLocks",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "locks",
    description: "Number of sessions waiting for lightweight locks over time",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-lwlocks-waiting",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.lwlocks.waiting", legend: "Waiting LWLocks" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10557",
    module: "DBM",
    title: "Lock Contention Overview",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "locks",
    description: "Both regular and lightweight lock contention over time",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-lock-contention",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.locks.waiting", legend: "Regular Locks" },
      { dialect: "tfql", expression: "db.timescaledb.lwlocks.waiting", legend: "Lightweight Locks" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10558",
    module: "DBM",
    title: "Lock Wait Spike Detection",
    component: "RegistryGraphPanel",
    chartType: "sparkline",
    signalType: "metrics",
    unit: "locks",
    description: "Mini chart for quick lock wait spike detection",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-lock-sparkline",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.locks.waiting + db.timescaledb.lwlocks.waiting", legend: "Total Waiting" },
    ],
    toggleable: true,
  },

];
