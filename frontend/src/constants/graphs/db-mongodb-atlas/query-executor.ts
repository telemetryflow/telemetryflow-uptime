import type { GraphDefinition } from "../types";

export const DBM_MONGODB_ATLAS_QUERY_EXECUTOR_GRAPHS: GraphDefinition[] = [
  // ─── Atlas Query Executor ──────────────────────────────────────────────
  {
    graphId: "DBM11811",
    module: "DBM",
    title: "Atlas Query Executor — Scanned vs Returned",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "docs/s",
    description: "Documents scanned and returned by the query executor (scan efficiency indicator)",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-query-executor",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.query_executor.scanned", legend: "Scanned" },
      { dialect: "tfql", expression: "mongodb.atlas.query_executor.scanned_objects", legend: "Scanned Objects" },
      { dialect: "tfql", expression: "mongodb.atlas.query_executor.returned", legend: "Returned" },
    ],
    toggleable: false,
  },

];
