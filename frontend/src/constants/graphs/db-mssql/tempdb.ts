import type { GraphDefinition } from "../types";

export const DBM_MSSQL_TEMPDB_GRAPHS: GraphDefinition[] = [
  // ── TempDB Detail ─────────────────────────────────────────────────────

  {
    graphId: "DBM10718",
    module: "DBM",
    title: "TempDB Free vs Total Space",
    component: "RegistryGraphPanel",
    chartType: "stacked-area",
    signalType: "metrics",
    unit: "MB",
    description: "TempDB free space and total size over time",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-tempdb-space",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.tempdb.total_size_mb", legend: "Total Size" },
      { dialect: "tfql", expression: "db.mssql.tempdb.free_space_mb", legend: "Free Space" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10719",
    module: "DBM",
    title: "TempDB Contention",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "",
    description: "TempDB allocation contention: wait count and wait time",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-tempdb-contention",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.tempdb.contention.wait_count", legend: "Wait Count" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10720",
    module: "DBM",
    title: "TempDB Contention Wait Time",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms",
    description: "TempDB allocation contention wait time in milliseconds",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-tempdb-contention-wait",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.tempdb.contention.wait_time_ms", legend: "Wait Time (ms)" },
    ],
    toggleable: true,
  },

];
