import type { GraphDefinition } from "../types";

export const DBM_MONGODB_COMMUNITY_ACTIVE_OPS_GRAPHS: GraphDefinition[] = [
  // ─── Active Operations ──────────────────────────────────────────────
  {
    graphId: "DBM10313",
    module: "DBM",
    title: "Active Operations",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "operations",
    description: "Currently active operations and those waiting for lock",
    dataSource: "db_mongodb_metrics",
    view: "db-monitoring/mongodb-community/MongodbCommunityOverviewView.vue",
    position: "mongodb-operations-active",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mongodb.operations.active", legend: "Active" },
      { dialect: "tfql", expression: "db.mongodb.operations.waiting_for_lock", legend: "Waiting for Lock" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10314",
    module: "DBM",
    title: "Long-Running Operations",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "operations",
    description: "Operations running longer than 1s, 10s and 60s",
    dataSource: "db_mongodb_metrics",
    view: "db-monitoring/mongodb-community/MongodbCommunityOverviewView.vue",
    position: "mongodb-operations-long",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mongodb.operations.running_longer_than_1s", legend: "> 1s" },
      { dialect: "tfql", expression: "db.mongodb.operations.running_longer_than_10s", legend: "> 10s" },
      { dialect: "tfql", expression: "db.mongodb.operations.running_longer_than_60s", legend: "> 60s" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10315",
    module: "DBM",
    title: "Active Operations by Type",
    component: "RegistryGraphPanel",
    chartType: "stacked-area",
    signalType: "metrics",
    unit: "operations",
    description: "Breakdown of active operations by type (insert, query, update, etc.)",
    dataSource: "db_mongodb_metrics",
    view: "db-monitoring/mongodb-community/MongodbCommunityOverviewView.vue",
    position: "mongodb-operations-by-type",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mongodb.operations.active_by_type", legendFormat: "{{operation}}", seriesKey: "operation" },
    ],
    toggleable: false,
  },
];
