import type { GraphDefinition } from "../types";

export const DBM_CLICKHOUSE_CLUSTER_GRAPHS: GraphDefinition[] = [
  // ── Cluster ──────────────────────────────────────────

  {
    graphId: "DBM10424",
    module: "DBM",
    title: "Cluster Error Rate",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "errors/s",
    description: "Cluster connection errors per shard replica",
    dataSource: "db_clickhouse_metrics",
    view: "db-monitoring/clickhouse/ClickHouseReplicationView.vue",
    position: "ch-cluster-errors",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.clickhouse.cluster.errors_count[5m])", legend: "Errors/s", legendFormat: "{{cluster}}/{{shard}}/{{replica}}" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10425",
    module: "DBM",
    title: "Cluster Shard Weight",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "",
    description: "Shard weight distribution across the cluster",
    dataSource: "db_clickhouse_metrics",
    view: "db-monitoring/clickhouse/ClickHouseReplicationView.vue",
    position: "ch-cluster-shard-weight",
    defaultQueries: [
      { dialect: "tfql", expression: "db.clickhouse.cluster.shard_weight", legend: "Weight", legendFormat: "{{cluster}}/shard-{{shard_num}}" },
    ],
    toggleable: true,
  },
];
