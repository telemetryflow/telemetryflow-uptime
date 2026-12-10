import type { GraphDefinition } from "../types";

export const DBM_POSTGRESQL_QUERY_ANALYTICS_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Query Analytics Detail (DBM10137–DBM10140)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10137",
    module: "DBM",
    title: "Top Queries by Calls",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "calls/s",
    description: "Query call rates for top-N queries",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/QueryAnalytics.vue",
    position: "postgresql-top-queries-calls",
    defaultQueries: [
      { dialect: "tfql", expression: "db.postgresql.queries.calls_rate", legendFormat: "{{queryid}}", seriesKey: "queryid" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10138",
    module: "DBM",
    title: "Top Queries by Execution Time",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms/s",
    description: "Query execution time rates for top-N queries",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/QueryAnalytics.vue",
    position: "postgresql-top-queries-time",
    defaultQueries: [
      { dialect: "tfql", expression: "db.postgresql.queries.exec_time_rate", legendFormat: "{{queryid}}", seriesKey: "queryid" },
      { dialect: "tfql", expression: "db.postgresql.queries.mean_exec_time", legendFormat: "{{queryid}} mean", seriesKey: "queryid" },
      { dialect: "tfql", expression: "db.postgresql.queries.max_exec_time", legendFormat: "{{queryid}} max", seriesKey: "queryid" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10139",
    module: "DBM",
    title: "Top Queries by Rows",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "rows/s",
    description: "Query row retrieval rates for top-N queries",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/QueryAnalytics.vue",
    position: "postgresql-top-queries-rows",
    defaultQueries: [
      { dialect: "tfql", expression: "db.postgresql.queries.rows_rate", legendFormat: "{{queryid}}", seriesKey: "queryid" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10140",
    module: "DBM",
    title: "Table Hot Update Ratio",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "percent",
    description: "Hot update ratio per table (high = good fillfactor, low = excessive page splits)",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/InstanceDetail.vue",
    position: "postgresql-hot-update",
    defaultQueries: [
      { dialect: "tfql", expression: "db.postgresql.table.hot_update_ratio", legendFormat: "{{tablename}}", seriesKey: "tablename" },
    ],
    toggleable: true,
  },
];
