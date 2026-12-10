import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_POSTGRESQL_EBS_TRANSACTIONS_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // EBS Balance & Transactions (DBM11429–DBM11432)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM11429', module: 'DBM', title: 'EBS Byte Balance', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: '%',
    description: 'EBS byte balance for gp2 volumes — depletion causes I/O throughput throttling',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-ebs-byte-balance',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.EBSByteBalance%', legend: 'Byte Balance' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11430', module: 'DBM', title: 'EBS IO Balance', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: '%',
    description: 'EBS I/O balance for gp2 volumes — depletion causes IOPS throttling',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-ebs-io-balance',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.EBSIOBalance%', legend: 'IO Balance' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11431', module: 'DBM', title: 'Transaction Commits & Rollbacks', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ops/s',
    description: 'Commit and rollback rates — high rollback rate may indicate application errors',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-txn-commit-roll',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.postgresql.ComCommit', legend: 'Commits' },
      { dialect: 'tfql', expression: 'aws.rds.postgresql.ComRollback', legend: 'Rollbacks' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11432', module: 'DBM', title: 'Checkpoints & Buffers', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ops/s',
    description: 'Checkpoint counts and buffer allocation — frequent checkpoints indicate tuning need',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-checkpoints',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.postgresql.CheckpointsReq', legend: 'Requested' },
      { dialect: 'tfql', expression: 'aws.rds.postgresql.CheckpointsTimed', legend: 'Timed' },
      { dialect: 'tfql', expression: 'aws.rds.postgresql.BuffersAllocated', legend: 'Buffers Alloc' },
    ],
    toggleable: true,
  },
];
