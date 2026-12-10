import type { GraphDefinition } from "../types";

export const DBM_MONGODB_ATLAS_GLOBAL_LOCK_GRAPHS: GraphDefinition[] = [
  // ─── Atlas Global Lock ─────────────────────────────────────────────────
  {
    graphId: "DBM11833",
    module: "DBM",
    title: "Atlas Global Lock Queue",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "operations",
    description: "Current queue length for global lock on Atlas (total, readers, writers)",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-global-lock-queue",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.global_lock.current_queue.total", legend: "Queue Total" },
      { dialect: "tfql", expression: "mongodb.atlas.global_lock.current_queue.readers", legend: "Queue Readers" },
      { dialect: "tfql", expression: "mongodb.atlas.global_lock.current_queue.writers", legend: "Queue Writers" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM11834",
    module: "DBM",
    title: "Atlas Active Clients",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "clients",
    description: "Active clients performing read and write operations on Atlas",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-active-clients",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.global_lock.active_clients.total", legend: "Total" },
      { dialect: "tfql", expression: "mongodb.atlas.global_lock.active_clients.readers", legend: "Readers" },
      { dialect: "tfql", expression: "mongodb.atlas.global_lock.active_clients.writers", legend: "Writers" },
    ],
    toggleable: false,
  },

];
