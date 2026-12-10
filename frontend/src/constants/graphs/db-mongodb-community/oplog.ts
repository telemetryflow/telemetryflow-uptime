import type { GraphDefinition } from "../types";

export const DBM_MONGODB_COMMUNITY_OPLOG_GRAPHS: GraphDefinition[] = [
  // ─── Oplog Details ──────────────────────────────────────────────────
  {
    graphId: "DBM10328",
    module: "DBM",
    title: "Oplog Size",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "Current and maximum oplog size",
    dataSource: "db_mongodb_metrics",
    view: "db-monitoring/mongodb-community/MongodbCommunityReplicaSetView.vue",
    position: "mongodb-oplog-size",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mongodb.oplog.size_bytes", legend: "Current Size" },
      { dialect: "tfql", expression: "db.mongodb.oplog.max_size_bytes", legend: "Max Size" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10329",
    module: "DBM",
    title: "Oplog Window",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "seconds",
    description: "Time window covered by the oplog (first to last entry)",
    dataSource: "db_mongodb_metrics",
    view: "db-monitoring/mongodb-community/MongodbCommunityReplicaSetView.vue",
    position: "mongodb-oplog-window",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mongodb.oplog.window_seconds", legend: "Window" },
    ],
    toggleable: false,
  },
];
