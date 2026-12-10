import type { GraphDefinition } from "../types";

export const DBM_MONGODB_ATLAS_ASSERTS_GRAPHS: GraphDefinition[] = [
  // ─── Atlas Asserts ─────────────────────────────────────────────────────
  {
    graphId: "DBM11832",
    module: "DBM",
    title: "Atlas Asserts",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "asserts/s",
    description: "Server assertions on Atlas: regular, warning, msg, user and rollovers",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-asserts",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.asserts.regular", legend: "Regular" },
      { dialect: "tfql", expression: "mongodb.atlas.asserts.warning", legend: "Warning" },
      { dialect: "tfql", expression: "mongodb.atlas.asserts.msg", legend: "Msg" },
      { dialect: "tfql", expression: "mongodb.atlas.asserts.user", legend: "User" },
      { dialect: "tfql", expression: "mongodb.atlas.asserts.rollovers", legend: "Rollovers" },
    ],
    toggleable: false,
  },

];
