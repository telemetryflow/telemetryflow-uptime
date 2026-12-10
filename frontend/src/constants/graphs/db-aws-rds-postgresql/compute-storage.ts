import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_POSTGRESQL_COMPUTE_STORAGE_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Compute & Storage (DBM11401–DBM11404)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM11401', module: 'DBM', title: 'CPU Utilization', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: '%',
    description: 'CPU utilization for RDS PostgreSQL instance',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-cpu',
    defaultQueries: [{ dialect: 'tfql', expression: 'rds.CPUUtilization', legend: 'CPU %' }],
    toggleable: false,
  },
  {
    graphId: 'DBM11402', module: 'DBM', title: 'Freeable Memory', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'bytes',
    description: 'Freeable memory on the RDS PostgreSQL instance',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-memory',
    defaultQueries: [{ dialect: 'tfql', expression: 'rds.FreeableMemory', legend: 'Free Memory' }],
    toggleable: false,
  },
  {
    graphId: 'DBM11403', module: 'DBM', title: 'Free Storage Space', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'bytes',
    description: 'Available storage space on the RDS PostgreSQL instance',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-storage',
    defaultQueries: [{ dialect: 'tfql', expression: 'rds.FreeStorageSpace', legend: 'Free Storage' }],
    toggleable: false,
  },
  {
    graphId: 'DBM11404', module: 'DBM', title: 'Database Connections', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'connections',
    description: 'Active database connections to the RDS PostgreSQL instance',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-connections',
    defaultQueries: [{ dialect: 'tfql', expression: 'rds.DatabaseConnections', legend: 'Connections' }],
    toggleable: false,
  },
];
