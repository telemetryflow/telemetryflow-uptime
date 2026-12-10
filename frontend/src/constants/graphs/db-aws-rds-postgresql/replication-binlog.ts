import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_POSTGRESQL_REPLICATION_BINLOG_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Replication & Binlog (DBM11417–DBM11420)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM11417', module: 'DBM', title: 'Replica Lag', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'seconds',
    description: 'Read replica lag for RDS PostgreSQL replicas',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-replica-lag',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.ReplicaLag', legend: 'Lag' },
      { dialect: 'tfql', expression: 'rds.ReplicaLagMaximum', legend: 'Max Lag' },
      { dialect: 'tfql', expression: 'rds.ReplicaLagMinimum', legend: 'Min Lag' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11418', module: 'DBM', title: 'Transaction Logs Disk Usage (WAL)', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'bytes',
    description: 'Disk space used by PostgreSQL WAL (transaction log) files',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-wal-disk',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.postgresql.TransactionLogsDiskUsage', legend: 'WAL Disk Usage' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11419', module: 'DBM', title: 'Transaction Logs Generation (WAL)', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'bytes/s',
    description: 'WAL generation rate — sustained high rates indicate write-heavy workload or long transactions',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-wal-gen',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.postgresql.TransactionLogsGeneration', legend: 'WAL Generation' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11420', module: 'DBM', title: 'Binary Log Disk Usage', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'bytes',
    description: 'Binary log disk usage — relevant when logical replication or CDC is enabled',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-binlog-disk',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.BinLogDiskUsage', legend: 'Binlog Size' },
    ],
    toggleable: true,
  },
];
