import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_AURORA_AURORA_CLONE_GRAPHS: GraphDefinition[] = [
  // ─── Aurora Clone ───────────────────────────────────────────────────
  {
    graphId: 'DBM11553',
    module: 'DBM',
    title: 'Clone Status',
    component: 'RegistryGraphPanel',
    chartType: 'stat',
    signalType: 'metrics',
    unit: 'status',
    description: 'Current status of Aurora clone instances',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-clone-status',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.CloneStatus', legend: 'Status', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },

];
