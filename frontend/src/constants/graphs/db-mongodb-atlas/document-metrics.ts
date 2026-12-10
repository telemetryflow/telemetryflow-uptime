import type { GraphDefinition } from "../types";

export const DBM_MONGODB_ATLAS_DOCUMENT_METRICS_GRAPHS: GraphDefinition[] = [
  // ─── Atlas Document Metrics ────────────────────────────────────────────
  {
    graphId: "DBM11812",
    module: "DBM",
    title: "Atlas Document Metrics",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "docs/s",
    description: "Documents inserted, returned, updated and deleted on Atlas",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-document-metrics",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.document.inserted", legend: "Inserted" },
      { dialect: "tfql", expression: "mongodb.atlas.document.returned", legend: "Returned" },
      { dialect: "tfql", expression: "mongodb.atlas.document.updated", legend: "Updated" },
      { dialect: "tfql", expression: "mongodb.atlas.document.deleted", legend: "Deleted" },
    ],
    toggleable: false,
  },

];
