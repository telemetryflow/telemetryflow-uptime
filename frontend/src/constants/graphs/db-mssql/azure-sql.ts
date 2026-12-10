import type { GraphDefinition } from "../types";

export const DBM_MSSQL_AZURE_SQL_GRAPHS: GraphDefinition[] = [
  // ── Azure SQL Metrics ─────────────────────────────────────────────────

  {
    graphId: "DBM10725",
    module: "DBM",
    title: "Azure SQL DTU Usage",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "%",
    description: "Azure SQL Database DTU utilization percentage",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-azure-dtu",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.azure.dtu_percent", legend: "DTU %" },
      { dialect: "tfql", expression: "db.mssql.azure.dtu_limit", legend: "DTU Limit" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10726",
    module: "DBM",
    title: "Azure SQL Resource Utilization",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "%",
    description: "Azure SQL CPU, Data IO, and Log IO percentages",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-azure-resources",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.azure.cpu_percent", legend: "CPU %" },
      { dialect: "tfql", expression: "db.mssql.azure.data_io_percent", legend: "Data IO %" },
      { dialect: "tfql", expression: "db.mssql.azure.log_io_percent", legend: "Log IO %" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10727",
    module: "DBM",
    title: "Azure SQL Storage Usage",
    component: "RegistryGraphPanel",
    chartType: "stacked-area",
    signalType: "metrics",
    unit: "MB",
    description: "Azure SQL Database storage used vs allocated",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-azure-storage",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.azure.storage_used_mb", legend: "Used" },
      { dialect: "tfql", expression: "db.mssql.azure.storage_allocated_mb", legend: "Allocated" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10728",
    module: "DBM",
    title: "Azure SQL Storage Percent",
    component: "RegistryGraphPanel",
    chartType: "gauge",
    signalType: "metrics",
    unit: "%",
    description: "Azure SQL Database storage utilization percentage",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-azure-storage-pct",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.azure.storage_percent", legend: "Storage %" },
    ],
    toggleable: true,
  },

];
