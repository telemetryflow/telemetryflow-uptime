import type { GraphDefinition } from "../types";

export const DBM_MONGODB_ATLAS_CONNECTIONS_GRAPHS: GraphDefinition[] = [
  // ─── Atlas Connections ─────────────────────────────────────────────────
  {
    graphId: "DBM11807",
    module: "DBM",
    title: "Atlas Connections",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "connections",
    description: "Current, available and total created connections on Atlas",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-connections",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.connections.current", legend: "Current" },
      { dialect: "tfql", expression: "mongodb.atlas.connections.available", legend: "Available" },
      { dialect: "tfql", expression: "mongodb.atlas.connections.total_created", legend: "Total Created" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM11808",
    module: "DBM",
    title: "Atlas Connection Pooling",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "connections",
    description: "Connection pool metrics: active, available, waiting and total pool size",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-connection-pooling",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.connections.pool.active", legend: "Pool Active" },
      { dialect: "tfql", expression: "mongodb.atlas.connections.pool.available", legend: "Pool Available" },
      { dialect: "tfql", expression: "mongodb.atlas.connections.pool.waiting", legend: "Pool Waiting" },
      { dialect: "tfql", expression: "mongodb.atlas.connections.pool.total", legend: "Pool Total" },
    ],
    toggleable: false,
  },

];
