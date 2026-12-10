import type { GraphDefinition } from "../types";

const VIEW = "db-monitoring/timescaledb/TimescaledbInstanceDetailView.vue";
const DS = "db_timescaledb_metrics";

export const DBM_TIMESCALEDB_BLOCKS_CACHE_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Blocks & Cache (DBM10507–DBM10511)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10507",
    module: "DBM",
    title: "Cache Hit Ratio",
    component: "RegistryGraphPanel",
    chartType: "gauge",
    signalType: "metrics",
    unit: "percent",
    description: "Buffer cache hit ratio (low = more disk I/O needed)",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-cache-hit-ratio",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.cache_hit_ratio", legend: "Hit Ratio" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10508",
    module: "DBM",
    title: "Block Hits vs Reads",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "blocks/s",
    description: "Buffer block hits and reads rate over time",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-block-hits-reads",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.timescaledb.blocks.hit[1m])", legend: "Hits/s" },
      { dialect: "tfql", expression: "rate(db.timescaledb.blocks.read[1m])", legend: "Reads/s" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10509",
    module: "DBM",
    title: "Block Read Rate",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "blocks/s",
    description: "Disk block read rate (spikes = cache misses)",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-block-read-detail",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.timescaledb.blocks.read[5m])", legend: "Reads/s (5m avg)" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10510",
    module: "DBM",
    title: "Cache Hit Ratio Trend",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "percent",
    description: "Cache hit ratio over time (drops indicate working set growth)",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-cache-hit-trend",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.cache_hit_ratio", legend: "Hit Ratio %" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10511",
    module: "DBM",
    title: "Block Operations Distribution",
    component: "RegistryGraphPanel",
    chartType: "donut",
    signalType: "metrics",
    unit: "blocks",
    description: "Proportion of cache hits to reads",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-block-distribution",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.blocks.hit", legend: "Hits" },
      { dialect: "tfql", expression: "db.timescaledb.blocks.read", legend: "Reads" },
    ],
    toggleable: true,
  },

];
