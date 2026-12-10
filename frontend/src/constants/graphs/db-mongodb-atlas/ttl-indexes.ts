import type { GraphDefinition } from "../types";

export const DBM_MONGODB_ATLAS_TTL_INDEXES_GRAPHS: GraphDefinition[] = [
  // ─── Atlas TTL Indexes ─────────────────────────────────────────────────
  {
    graphId: "DBM11820",
    module: "DBM",
    title: "Atlas TTL Index Deletes",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "docs/s",
    description: "Documents deleted by TTL indexes on Atlas",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasIndexesView.vue",
    position: "atlas-ttl-deletes",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.ttl.deletes", legend: "TTL Deletes" },
      { dialect: "tfql", expression: "mongodb.atlas.ttl.deleted_documents", legend: "Deleted Documents" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM11821",
    module: "DBM",
    title: "Atlas TTL Passes",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "passes",
    description: "Number of TTL background task passes on Atlas",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasIndexesView.vue",
    position: "atlas-ttl-passes",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.ttl.passes", legend: "TTL Passes" },
    ],
    toggleable: false,
  },

];
