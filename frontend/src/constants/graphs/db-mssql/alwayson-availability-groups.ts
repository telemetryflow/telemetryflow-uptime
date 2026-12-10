import type { GraphDefinition } from "../types";

export const DBM_MSSQL_ALWAYSON_AVAILABILITY_GROUPS_GRAPHS: GraphDefinition[] = [
  // ── AlwaysOn Availability Groups ──────────────────────────────────────

  {
    graphId: "DBM10721",
    module: "DBM",
    title: "AG Synchronization Health",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "",
    description: "AlwaysOn AG synchronization state per replica-database pair",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-ag-sync-health",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.ag.sync_state", legendFormat: "{{ mssql_ag_replica }}/{{ mssql_ag_database }}" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10722",
    module: "DBM",
    title: "AG Log Send Rate",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "KB/s",
    description: "AlwaysOn AG log send rate per replica",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-ag-log-send-rate",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.ag.log_send_rate_kb_sec", legendFormat: "{{ mssql_ag_replica }}" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10723",
    module: "DBM",
    title: "AG Redo Rate",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "KB/s",
    description: "AlwaysOn AG redo rate per replica",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-ag-redo-rate",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.ag.redo_rate_kb_sec", legendFormat: "{{ mssql_ag_replica }}" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10724",
    module: "DBM",
    title: "AG Secondary Lag",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "s",
    description: "Time lag in seconds between primary and secondary replicas",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-ag-secondary-lag",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.ag.secondary_lag_seconds", legendFormat: "{{ mssql_ag_replica }}" },
    ],
    toggleable: true,
  },

];
