import type { GraphDefinition } from "../types";

const VIEW = "db-monitoring/timescaledb/TimescaledbInstanceDetailView.vue";
const DS = "db_timescaledb_metrics";

export const DBM_TIMESCALEDB_TIERING_ADVANCED_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Tiering & Advanced (DBM10559–DBM10562)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10559",
    module: "DBM",
    title: "Tiering Status",
    component: "RegistryGraphPanel",
    chartType: "stat",
    signalType: "metrics",
    unit: "status",
    description: "Whether storage tiering is enabled",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-tiering-status",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.tiering.enabled", legend: "Tiering Enabled" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10560",
    module: "DBM",
    title: "Storage Overview",
    component: "RegistryGraphPanel",
    chartType: "stacked-area",
    signalType: "metrics",
    unit: "bytes",
    description: "Hypertable storage breakdown: data, index, TOAST over time",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-storage-overview",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.hypertable.total_bytes", legend: "Total" },
      { dialect: "tfql", expression: "db.timescaledb.hypertable.index_bytes", legend: "Index" },
      { dialect: "tfql", expression: "db.timescaledb.hypertable.toast_bytes", legend: "TOAST" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10561",
    module: "DBM",
    title: "Hypertable Storage Growth Rate",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes/s",
    description: "Rate of storage growth per hypertable",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-storage-growth-rate",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.timescaledb.hypertable.total_bytes[1h])", legendFormat: "{{hypertable}}", seriesKey: "hypertable" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10562",
    module: "DBM",
    title: "Instance Health Summary",
    component: "RegistryGraphPanel",
    chartType: "dynamic",
    signalType: "mixed",
    unit: "mixed",
    description: "Combined overview: connections, cache hit, compression ratio, stuck jobs, lock waits",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-health-summary",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.connections.active / db.timescaledb.connections.total * 100", legend: "Conn Utilization %" },
      { dialect: "tfql", expression: "db.timescaledb.cache_hit_ratio", legend: "Cache Hit %" },
      { dialect: "tfql", expression: "db.timescaledb.compression.ratio", legend: "Compression Ratio" },
      { dialect: "tfql", expression: "db.timescaledb.jobs.stuck_count", legend: "Stuck Jobs" },
      { dialect: "tfql", expression: "db.timescaledb.locks.waiting", legend: "Waiting Locks" },
    ],
    toggleable: false,
  },
];
