import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_AURORA_AURORA_BACKTRACK_GRAPHS: GraphDefinition[] = [
  // ─── Aurora Backtrack ───────────────────────────────────────────────
  {
    graphId: 'DBM11550',
    module: 'DBM',
    title: 'Backtrack Window',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'seconds',
    description: 'Backtrack window target and actual change records stored',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-backtrack-window',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.BacktrackWindow', legend: 'Window (s)' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11551',
    module: 'DBM',
    title: 'Backtrack Change Records',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'count',
    description: 'Number of change records stored for backtrack',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-backtrack-records',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.BacktrackChangeRecordsStored', legend: 'Change Records' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11552',
    module: 'DBM',
    title: 'Backtrack Usage (GB)',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'GB',
    description: 'Storage consumed by backtrack change records',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-backtrack-usage',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.BacktrackUsageGB', legend: 'Usage (GB)' },
    ],
    toggleable: false,
  },

];
