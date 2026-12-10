import type { GraphDefinition } from "../types";

export const DBM_MONGODB_ATLAS_COLLECTIONS_GRAPHS: GraphDefinition[] = [
  // ─── Atlas Collections ─────────────────────────────────────────────────
  {
    graphId: "DBM11839",
    module: "DBM",
    title: "Atlas Database Sizes",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "bytes",
    description: "Data, storage and index sizes per database on Atlas",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasCollectionsView.vue",
    position: "atlas-database-sizes",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.database.data_size_bytes", legendFormat: "{{database}} data", seriesKey: "database" },
      { dialect: "tfql", expression: "mongodb.atlas.database.storage_size_bytes", legendFormat: "{{database}} storage", seriesKey: "database" },
      { dialect: "tfql", expression: "mongodb.atlas.database.index_size_bytes", legendFormat: "{{database}} index", seriesKey: "database" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM11840",
    module: "DBM",
    title: "Atlas Collection Document Counts",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "documents",
    description: "Document count and average document size per collection on Atlas",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasCollectionsView.vue",
    position: "atlas-collection-documents",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.collection.document_count", legendFormat: "{{collection}} docs", seriesKey: "collection" },
      { dialect: "tfql", expression: "mongodb.atlas.collection.avg_document_size_bytes", legendFormat: "{{collection}} avg size", seriesKey: "collection" },
    ],
    toggleable: false,
  },
];
