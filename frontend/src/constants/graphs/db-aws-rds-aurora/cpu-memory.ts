import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_AURORA_CPU_MEMORY_GRAPHS: GraphDefinition[] = [
  // ─── CPU / Memory ───────────────────────────────────────────────────
  {
    graphId: 'DBM11501',
    module: 'DBM',
    title: 'CPU Utilization',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: '%',
    description: 'CPU utilization per Aurora instance',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-cpu',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.CPUUtilization', legend: 'CPU', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11511',
    module: 'DBM',
    title: 'Freeable Memory',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'MB',
    description: 'Freeable memory per instance',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-memory',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.FreeableMemory', legend: 'Free Memory', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11516',
    module: 'DBM',
    title: 'Memory Utilization',
    component: 'RegistryGraphPanel',
    chartType: 'gauge',
    signalType: 'metrics',
    unit: '%',
    description: 'Memory utilization derived from freeable memory vs total allocated',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-memory-util',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.MemoryUtilization', legend: 'Memory %', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11517',
    module: 'DBM',
    title: 'Swap Usage',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'MB',
    description: 'Swap space used per Aurora instance',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-swap',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.SwapUsage', legend: 'Swap', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },

];
