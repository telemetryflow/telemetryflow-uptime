import type { GraphDefinition } from "../types";

export const DBM_CLICKHOUSE_MUTATIONS_GRAPHS: GraphDefinition[] = [
  // ── Mutations ────────────────────────────────────────

  {
    graphId: "DBM10418",
    module: "DBM",
    title: "Mutation Progress",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "parts",
    description: "Mutation completion status and remaining parts",
    dataSource: "db_clickhouse_metrics",
    view: "db-monitoring/clickhouse/ClickHouseTablesView.vue",
    position: "ch-mutation-progress",
    defaultQueries: [
      { dialect: "tfql", expression: "db.clickhouse.mutation.is_done", legend: "Done", legendFormat: "{{table}}" },
      { dialect: "tfql", expression: "db.clickhouse.mutation.parts_to_do", legend: "Parts To Do", legendFormat: "{{table}}" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10419",
    module: "DBM",
    title: "Mutation Failures",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "",
    description: "Mutation failure status per table (1 = failed)",
    dataSource: "db_clickhouse_metrics",
    view: "db-monitoring/clickhouse/ClickHouseTablesView.vue",
    position: "ch-mutation-failures",
    defaultQueries: [
      { dialect: "tfql", expression: "db.clickhouse.mutation.has_failure", legend: "Has Failure", legendFormat: "{{table}}" },
    ],
    toggleable: true,
  },
];
