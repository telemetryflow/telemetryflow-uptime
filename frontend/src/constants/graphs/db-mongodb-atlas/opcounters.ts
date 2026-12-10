import type { GraphDefinition } from "../types";

export const DBM_MONGODB_ATLAS_OPCOUNTERS_GRAPHS: GraphDefinition[] = [
  // ─── Atlas Opcounters ──────────────────────────────────────────────────
  {
    graphId: "DBM11809",
    module: "DBM",
    title: "Atlas Opcounters",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ops/s",
    description: "Atlas database operations per second (insert, query, update, delete, getmore, command)",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-opcounters",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.opcounters.insert", legend: "Insert" },
      { dialect: "tfql", expression: "mongodb.atlas.opcounters.query", legend: "Query" },
      { dialect: "tfql", expression: "mongodb.atlas.opcounters.update", legend: "Update" },
      { dialect: "tfql", expression: "mongodb.atlas.opcounters.delete", legend: "Delete" },
      { dialect: "tfql", expression: "mongodb.atlas.opcounters.getmore", legend: "GetMore" },
      { dialect: "tfql", expression: "mongodb.atlas.opcounters.command", legend: "Command" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM11810",
    module: "DBM",
    title: "Atlas Query Throughput",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ops/s",
    description: "Total query throughput combining all operation types",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-query-throughput",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.opcounters.total", legend: "Total Ops" },
      { dialect: "tfql", expression: "mongodb.atlas.opcounters.read_total", legend: "Read Ops" },
      { dialect: "tfql", expression: "mongodb.atlas.opcounters.write_total", legend: "Write Ops" },
    ],
    toggleable: false,
  },

];
