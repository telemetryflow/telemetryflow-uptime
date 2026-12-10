import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_AURORA_DISK_IO_GRAPHS: GraphDefinition[] = [
  // ─── Disk I/O ───────────────────────────────────────────────────────
  {
    graphId: 'DBM11546',
    module: 'DBM',
    title: 'Disk Queue Depth',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'count',
    description: 'Number of I/O requests queued',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-disk-queue',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.DiskQueueDepth', legend: 'Queue Depth', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11547',
    module: 'DBM',
    title: 'Disk I/O (Read/Write Latency)',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ms',
    description: 'Average read and write latency at the disk level',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-disk-latency',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.ReadLatency', legend: 'Read Latency' },
      { dialect: 'tfql', expression: 'aurora.WriteLatency', legend: 'Write Latency' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11548',
    module: 'DBM',
    title: 'Free Local Storage',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'GB',
    description: 'Free local storage on the Aurora instance',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-free-local-storage',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.FreeLocalStorage', legend: 'Free Local (GB)', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },

];
