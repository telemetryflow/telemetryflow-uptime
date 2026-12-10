import type { GraphDefinition } from "../types";

const VIEW = "db-monitoring/timescaledb/TimescaledbInstanceDetailView.vue";
const DS = "db_timescaledb_metrics";

export const DBM_TIMESCALEDB_COMPRESSION_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Compression (DBM10525–DBM10531)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10525",
    module: "DBM",
    title: "Compression Ratio",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ratio",
    description: "Compression ratio across hypertables over time",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-compression-ratio",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.compression.ratio", legend: "Ratio" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10526",
    module: "DBM",
    title: "Compression Savings",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "Bytes saved by compression over time",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-compression-savings",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.compression.savings_bytes", legend: "Savings" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10527",
    module: "DBM",
    title: "Before vs After Compression Size",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "Total data size before and after compression",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-compression-before-after",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.compression.before_total_bytes", legend: "Before" },
      { dialect: "tfql", expression: "db.timescaledb.compression.after_total_bytes", legend: "After" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10528",
    module: "DBM",
    title: "Compressed vs Uncompressed Chunk Count",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "chunks",
    description: "Number of compressed and uncompressed chunks",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-compression-chunk-counts",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.compression.chunks_compressed", legend: "Compressed" },
      { dialect: "tfql", expression: "db.timescaledb.compression.chunks_uncompressed", legend: "Uncompressed" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10529",
    module: "DBM",
    title: "Compression Backlog",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "chunks",
    description: "Chunks waiting to be compressed (backlog growth = compression lag)",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-compression-backlog",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.compression.backlog_chunks", legend: "Backlog" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10530",
    module: "DBM",
    title: "Compression Ratio Gauge",
    component: "RegistryGraphPanel",
    chartType: "gauge",
    signalType: "metrics",
    unit: "ratio",
    description: "Current overall compression ratio",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-compression-ratio-gauge",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.compression.ratio", legend: "Ratio" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10531",
    module: "DBM",
    title: "Compression Savings Total",
    component: "RegistryGraphPanel",
    chartType: "stat",
    signalType: "metrics",
    unit: "bytes",
    description: "Total storage saved by compression",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-compression-savings-stat",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.compression.savings_bytes", legend: "Total Saved" },
    ],
    toggleable: true,
  },

];
