import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_POSTGRESQL_CONNECTION_LIMITS_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Connection & Resource Limits (DBM11425–DBM11428)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM11425', module: 'DBM', title: 'Login Failures', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'failures',
    description: 'Failed authentication attempts — may indicate brute-force attacks or misconfigured clients',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-login-failures',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.postgresql.LoginFailures', legend: 'Login Failures' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11426', module: 'DBM', title: 'Connection Errors', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'errors',
    description: 'Connection-level errors — may indicate network issues, auth problems, or resource exhaustion',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-conn-errors',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.postgresql.ConnectionErrors', legend: 'Errors' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11427', module: 'DBM', title: 'Active Connections', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'connections',
    description: 'Currently active database connections — compare against max_connections limit',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-active-connections',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.DatabaseConnections', legend: 'Active' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11428', module: 'DBM', title: 'Max Used Connections', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'connections',
    description: 'High-water mark for concurrent connections — compare against max_connections setting',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-max-connections',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.postgresql.MaxUsedConnections', legend: 'Max Used' },
      { dialect: 'tfql', expression: 'aws.rds.postgresql.TotalConnections', legend: 'Total' },
    ],
    toggleable: true,
  },
];
