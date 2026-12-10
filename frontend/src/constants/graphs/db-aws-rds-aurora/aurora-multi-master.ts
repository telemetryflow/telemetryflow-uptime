import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_AURORA_AURORA_MULTI_MASTER_GRAPHS: GraphDefinition[] = [
  // ─── Aurora Multi-Master ────────────────────────────────────────────
  {
    graphId: 'DBM11556',
    module: 'DBM',
    title: 'Multi-Master Conflict Rate',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'conflicts/s',
    description: 'Write conflict rate across multi-master instances',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-mm-conflict',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.MultiMasterConflicts', legend: 'Conflicts', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11557',
    module: 'DBM',
    title: 'Multi-Master Transaction LSN',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'LSN',
    description: 'Log sequence number progression per multi-master writer',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-mm-lsn',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.MultiMasterLSN', legend: 'LSN', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },

];
