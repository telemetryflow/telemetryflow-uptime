import type { GraphDefinition } from "../types";

export const DBM_MSSQL_WAIT_STATS_GRAPHS: GraphDefinition[] = [
  // ── Wait Stats Detail ─────────────────────────────────────────────────

  {
    graphId: "DBM10711",
    module: "DBM",
    title: "Wait Tasks Count",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "",
    description: "Cumulative waiting tasks count by wait type",
    dataSource: "db_mssql_waits",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-wait-tasks-count",
    defaultQueries: [
      { dialect: "tfql", expression: "top(10, db.mssql.wait.waiting_tasks_count)", legend: "{{ wait_type }}" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10712",
    module: "DBM",
    title: "Signal Wait Time",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms",
    description: "Signal wait time (time spent on runnable queue) by wait type",
    dataSource: "db_mssql_waits",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-signal-wait",
    defaultQueries: [
      { dialect: "tfql", expression: "top(10, db.mssql.wait.signal_wait_time_ms)", legend: "{{ wait_type }}" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10713",
    module: "DBM",
    title: "Max Wait Time",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "ms",
    description: "Maximum wait time recorded per wait type",
    dataSource: "db_mssql_waits",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-max-wait",
    defaultQueries: [
      { dialect: "tfql", expression: "top(10, db.mssql.wait.max_wait_time_ms)", legend: "{{ wait_type }}" },
    ],
    toggleable: true,
  },

];
