import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_MYSQL_DISK_IO_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Disk I/O, Replica Lag, PI Load, Swap (DBM10459–DBM10462)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM10459', module: 'DBM', title: 'Disk Queue Depth', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ops',
    description: 'Number of outstanding IO requests',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-disk-queue',
    defaultQueries: [{ dialect: 'tfql', expression: 'rds.DiskQueueDepth', legend: 'Queue Depth' }],
    toggleable: false,
  },
  {
    graphId: 'DBM10460', module: 'DBM', title: 'Replica Lag', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'seconds',
    description: 'Replication lag for read replicas',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-replica-lag',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.ReplicaLag', legend: 'Lag' },
      { dialect: 'tfql', expression: 'rds.ReplicaLagMaximum', legend: 'Max Lag' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM10461', module: 'DBM', title: 'Database Load (PI)', component: 'RegistryGraphPanel',
    chartType: 'stacked-area', signalType: 'metrics', unit: 'avg active sessions',
    description: 'Database load by wait event type (requires Performance Insights)',
    dataSource: 'db_rds_mysql_pi_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-pi-load',
    defaultQueries: [{ dialect: 'tfql', expression: 'pi.db.load.avg', legend: '{{dimensionValue}}', seriesKey: 'dimensionValue' }],
    toggleable: false,
  },
  {
    graphId: 'DBM10462', module: 'DBM', title: 'Swap Usage', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'bytes',
    description: 'Swap space usage',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-swap',
    defaultQueries: [{ dialect: 'tfql', expression: 'rds.SwapUsage', legend: 'Swap' }],
    toggleable: false,
  },
];
