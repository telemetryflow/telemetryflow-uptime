import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_AURORA_AURORA_SERVERLESS_GRAPHS: GraphDefinition[] = [
  // ─── Aurora Serverless ──────────────────────────────────────────────
  {
    graphId: 'DBM11509',
    module: 'DBM',
    title: 'ACU Utilization (Serverless)',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ACU',
    description: 'Aurora Capacity Unit utilization for serverless instances',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/ServerlessCapacity.vue',
    position: 'aurora-acu',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.ACUUtilization', legend: 'ACU', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11549',
    module: 'DBM',
    title: 'Serverless Capacity (Min/Max)',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ACU',
    description: 'Configured and actual ACU capacity for serverless v2',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/ServerlessCapacity.vue',
    position: 'aurora-serverless-capacity',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.ServerlessDatabaseCapacity', legend: 'Capacity' },
      { dialect: 'tfql', expression: 'aurora.ACUUtilization', legend: 'ACU Used' },
    ],
    toggleable: false,
  },

];
