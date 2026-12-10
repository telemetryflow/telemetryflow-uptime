import type { GraphDefinition } from "../types";

const VIEW = "db-monitoring/timescaledb/TimescaledbInstanceDetailView.vue";
const DS = "db_timescaledb_metrics";

export const DBM_TIMESCALEDB_HYPERTABLE_STORAGE_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Hypertable Storage & Layout (DBM10512–DBM10518)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10512",
    module: "DBM",
    title: "Hypertable Storage Breakdown",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "Total, index, and TOAST bytes per hypertable",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-hypertable-storage",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.hypertable.total_bytes", legendFormat: "{{hypertable}} total", seriesKey: "hypertable" },
      { dialect: "tfql", expression: "db.timescaledb.hypertable.index_bytes", legendFormat: "{{hypertable}} index", seriesKey: "hypertable" },
      { dialect: "tfql", expression: "db.timescaledb.hypertable.toast_bytes", legendFormat: "{{hypertable}} toast", seriesKey: "hypertable" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10513",
    module: "DBM",
    title: "Hypertable Count",
    component: "RegistryGraphPanel",
    chartType: "stat",
    signalType: "metrics",
    unit: "hypertables",
    description: "Total number of hypertables in the database",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-hypertable-count",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.hypertable.count", legend: "Hypertables" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10514",
    module: "DBM",
    title: "Chunks per Hypertable",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "chunks",
    description: "Number of chunks per hypertable",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-hypertable-chunks",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.hypertable.num_chunks", legendFormat: "{{hypertable}}", seriesKey: "hypertable" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10515",
    module: "DBM",
    title: "Dimensions per Hypertable",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "dimensions",
    description: "Number of partitioning dimensions per hypertable",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-hypertable-dimensions",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.hypertable.num_dimensions", legendFormat: "{{hypertable}}", seriesKey: "hypertable" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10516",
    module: "DBM",
    title: "Hypertable Compression Status",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "hypertables",
    description: "Number of hypertables with compression enabled",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-hypertable-compression-enabled",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.hypertable.compression_enabled", legendFormat: "{{hypertable}}", seriesKey: "hypertable" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10517",
    module: "DBM",
    title: "Hypertable Index Size",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "Index size per hypertable over time",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-hypertable-index-size",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.hypertable.index_bytes", legendFormat: "{{hypertable}}", seriesKey: "hypertable" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10518",
    module: "DBM",
    title: "Hypertable TOAST Size",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "TOAST (out-of-line) data size per hypertable",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-hypertable-toast-size",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.hypertable.toast_bytes", legendFormat: "{{hypertable}}", seriesKey: "hypertable" },
    ],
    toggleable: true,
  },

];
