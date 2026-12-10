import type { GraphDefinition } from "../types";

const VIEW = "db-monitoring/timescaledb/TimescaledbInstanceDetailView.vue";
const DS = "db_timescaledb_metrics";

export const DBM_TIMESCALEDB_CHUNK_MANAGEMENT_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Chunk Management (DBM10519–DBM10524)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10519",
    module: "DBM",
    title: "Total Chunks",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "chunks",
    description: "Total chunk count across all hypertables",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-chunks-total",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.chunks.total", legend: "Total Chunks" },
      { dialect: "tfql", expression: "db.timescaledb.chunks.total_compressed", legend: "Compressed" },
      { dialect: "tfql", expression: "db.timescaledb.chunks.total_uncompressed", legend: "Uncompressed" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10520",
    module: "DBM",
    title: "Compressed vs Uncompressed Chunks",
    component: "RegistryGraphPanel",
    chartType: "stacked-area",
    signalType: "metrics",
    unit: "chunks",
    description: "Chunk compression state over time",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-chunks-compression-state",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.chunks.compressed_count", legend: "Compressed" },
      { dialect: "tfql", expression: "db.timescaledb.chunks.uncompressed_count", legend: "Uncompressed" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10521",
    module: "DBM",
    title: "Chunk Count Growth",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "chunks",
    description: "Rate of new chunk creation",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-chunks-growth",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.timescaledb.chunks.count[1h])", legend: "New Chunks/h" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10522",
    module: "DBM",
    title: "Chunk Size Distribution",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "bytes",
    description: "Average and total chunk size",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-chunks-size",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.chunks.avg_size_bytes", legend: "Avg Chunk Size" },
      { dialect: "tfql", expression: "db.timescaledb.chunks.total_size_bytes", legend: "Total Chunk Size" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10523",
    module: "DBM",
    title: "Total Chunk Disk Usage",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "Total chunk disk usage over time",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-chunks-disk-usage",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.chunks.total_size_bytes", legend: "Total Size" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10524",
    module: "DBM",
    title: "Compression Coverage",
    component: "RegistryGraphPanel",
    chartType: "gauge",
    signalType: "metrics",
    unit: "percent",
    description: "Percentage of chunks that are compressed",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-chunks-compression-pct",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.chunks.total_compressed / db.timescaledb.chunks.total * 100", legend: "Compressed %" },
    ],
    toggleable: false,
  },

];
