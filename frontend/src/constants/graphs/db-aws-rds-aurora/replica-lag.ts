import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_AURORA_REPLICA_LAG_GRAPHS: GraphDefinition[] = [
  // ─── Replica Lag ────────────────────────────────────────────────────
  {
    graphId: 'DBM11504',
    module: 'DBM',
    title: 'Replica Lag',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ms',
    description: 'Replication lag across reader instances',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-replica-lag',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.ReplicaLag', legend: 'Lag', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11529',
    module: 'DBM',
    title: 'Replica Lag (Maximum)',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ms',
    description: 'Maximum replication lag among all reader instances',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-replica-lag-max',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.ReplicaLagMax', legend: 'Max Lag' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11530',
    module: 'DBM',
    title: 'Aurora Replica Lag (Binlog)',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ms',
    description: 'Binlog replication lag for Aurora MySQL replicas',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-binlog-replica-lag',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora_mysql.BinlogReplicaLag', legend: 'Binlog Lag', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11515',
    module: 'DBM',
    title: 'Global Replication Lag',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ms',
    description: 'Cross-region replication lag for global database secondaries',
    dataSource: 'db_aurora_global_database',
    view: 'db-monitoring/aws-rds-aurora/GlobalDatabase.vue',
    position: 'aurora-global-lag',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.global.replication_lag_ms', legend: 'Lag', legendFormat: '{{region}}', seriesKey: 'region' },
    ],
    toggleable: false,
  },

];
