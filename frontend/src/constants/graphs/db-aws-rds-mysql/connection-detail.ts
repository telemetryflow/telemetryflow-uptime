import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_MYSQL_CONNECTION_DETAIL_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Connection Detail (DBM10483–DBM10486)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM10483', module: 'DBM', title: 'Connection Errors', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'errors',
    description: 'Aborted clients and aborted connects — may indicate network issues or auth problems',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-conn-errors',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.ConnectionErrorsAbortedConnects', legend: 'Aborted Connects' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.ConnectionErrorsInternal', legend: 'Internal Errors' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.ConnectionErrorsMaxConnections', legend: 'Max Conn Errors' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.ConnectionErrorsPeerAddress', legend: 'Peer Address Errors' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10484', module: 'DBM', title: 'Burst Balance', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: '%',
    description: 'EBS burst balance for gp2/gp3 volumes — low balance throttles I/O',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-burst-balance',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.BurstBalance', legend: 'Burst Balance' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10485', module: 'DBM', title: 'Login Failures', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'failures',
    description: 'Failed authentication attempts — may indicate brute-force attacks',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-login-failures',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.LoginFailures', legend: 'Login Failures' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.AbortedConnects', legend: 'Aborted Connects' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10486', module: 'DBM', title: 'Max Used Connections', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'connections',
    description: 'High-water mark for concurrent connections — compare against max_connections limit',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-max-conn',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.MaxUsedConnections', legend: 'Max Used' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.ThreadsConnected', legend: 'Current' },
    ],
    toggleable: true,
  },
];
