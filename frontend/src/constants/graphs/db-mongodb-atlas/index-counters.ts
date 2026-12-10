import type { GraphDefinition } from "../types";

export const DBM_MONGODB_ATLAS_INDEX_COUNTERS_GRAPHS: GraphDefinition[] = [
  // ─── Atlas Index Counters ──────────────────────────────────────────────
  {
    graphId: "DBM11818",
    module: "DBM",
    title: "Atlas Index Counter — Accesses",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "accesses/s",
    description: "Index accesses (hits and misses) on Atlas",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasIndexesView.vue",
    position: "atlas-index-accesses",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.index_counters.accesses", legend: "Accesses" },
      { dialect: "tfql", expression: "mongodb.atlas.index_counters.hits", legend: "Hits" },
      { dialect: "tfql", expression: "mongodb.atlas.index_counters.miss", legend: "Misses" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM11819",
    module: "DBM",
    title: "Atlas Index Sizes",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "bytes",
    description: "Size of each index on disk for Atlas collections",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasIndexesView.vue",
    position: "atlas-index-sizes",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.index.size_bytes", legendFormat: "{{index}}", seriesKey: "index" },
    ],
    toggleable: false,
  },

];
