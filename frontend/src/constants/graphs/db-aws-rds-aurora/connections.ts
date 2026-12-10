import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_AURORA_CONNECTIONS_GRAPHS: GraphDefinition[] = [
  // ─── Connections ────────────────────────────────────────────────────
  {
    graphId: 'DBM11502',
    module: 'DBM',
    title: 'Active Connections',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'connections',
    description: 'Active database connections per instance',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-connections',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.ActiveConnections', legend: 'Connections', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11520',
    module: 'DBM',
    title: 'Connection Attempts',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'count',
    description: 'Total connection attempts per minute',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-connection-attempts',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.LoginFailures', legend: 'Failed Logins' },
      { dialect: 'tfql', expression: 'aurora.ActiveConnections', legend: 'Active' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11521',
    module: 'DBM',
    title: 'Login Failures',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'count',
    description: 'Failed authentication attempts over time',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-login-failures',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.LoginFailures', legend: 'Failures', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },

];
