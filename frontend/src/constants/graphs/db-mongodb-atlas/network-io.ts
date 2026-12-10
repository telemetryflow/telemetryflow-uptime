import type { GraphDefinition } from "../types";

export const DBM_MONGODB_ATLAS_NETWORK_IO_GRAPHS: GraphDefinition[] = [
  // ─── Atlas Network I/O ─────────────────────────────────────────────────
  {
    graphId: "DBM11813",
    module: "DBM",
    title: "Atlas Network I/O",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "Network bytes in and bytes out for the Atlas cluster",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-network-io",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.network.bytes_in", legend: "Bytes In" },
      { dialect: "tfql", expression: "mongodb.atlas.network.bytes_out", legend: "Bytes Out" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM11814",
    module: "DBM",
    title: "Atlas Network Requests",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "req/s",
    description: "Number of network requests received by the Atlas cluster",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-network-requests",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.network.num_requests", legend: "Requests" },
    ],
    toggleable: false,
  },

];
