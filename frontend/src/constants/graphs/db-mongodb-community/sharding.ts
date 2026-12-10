import type { GraphDefinition } from "../types";

export const DBM_MONGODB_COMMUNITY_SHARDING_GRAPHS: GraphDefinition[] = [
  // ─── Sharding / Cluster Summary ─────────────────────────────────────
  {
    graphId: "DBM10343",
    module: "DBM",
    title: "Shard Count",
    component: "RegistryGraphPanel",
    chartType: "stat",
    signalType: "metrics",
    unit: "shards",
    description: "Total number of shards in the cluster",
    dataSource: "db_mongodb_metrics",
    view: "db-monitoring/mongodb-community/MongodbCommunityShardingView.vue",
    position: "mongodb-shard-count",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mongodb.sharding.total_shards", legend: "Total Shards" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10344",
    module: "DBM",
    title: "Balancer Status",
    component: "RegistryGraphPanel",
    chartType: "stat",
    signalType: "metrics",
    unit: "status",
    description: "Whether the balancer is enabled (1) or disabled (0)",
    dataSource: "db_mongodb_metrics",
    view: "db-monitoring/mongodb-community/MongodbCommunityShardingView.vue",
    position: "mongodb-balancer-status",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mongodb.sharding.balancer_enabled", legend: "Balancer Enabled" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10345",
    module: "DBM",
    title: "Shard Member States",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "state",
    description: "State of each shard in the cluster",
    dataSource: "db_mongodb_metrics",
    view: "db-monitoring/mongodb-community/MongodbCommunityShardingView.vue",
    position: "mongodb-shard-states",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mongodb.sharding.member_state", legendFormat: "{{shard}}", seriesKey: "shard" },
    ],
    toggleable: false,
  },
];
