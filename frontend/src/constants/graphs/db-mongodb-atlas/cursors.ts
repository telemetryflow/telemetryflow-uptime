import type { GraphDefinition } from "../types";

export const DBM_MONGODB_ATLAS_CURSORS_GRAPHS: GraphDefinition[] = [
  // ─── Atlas Cursors ─────────────────────────────────────────────────────
  {
    graphId: "DBM11831",
    module: "DBM",
    title: "Atlas Cursors",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "cursors",
    description: "Open cursors (total, no-timeout, pinned) and timed-out cursors on Atlas",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-cursors",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.cursors.open.total", legend: "Open Total" },
      { dialect: "tfql", expression: "mongodb.atlas.cursors.open.no_timeout", legend: "Open No Timeout" },
      { dialect: "tfql", expression: "mongodb.atlas.cursors.open.pinned", legend: "Open Pinned" },
      { dialect: "tfql", expression: "mongodb.atlas.cursors.timed_out", legend: "Timed Out" },
    ],
    toggleable: false,
  },

];
