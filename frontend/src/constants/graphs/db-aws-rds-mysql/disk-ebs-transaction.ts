import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_MYSQL_DISK_EBS_TXN_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Disk I/O Detail, EBS, Transaction Detail (DBM10487–DBM10490)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM10487', module: 'DBM', title: 'EBS Byte Balance', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: '%',
    description: 'EBS byte balance for gp2 volumes — depletion causes I/O throttling',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-ebs-byte-balance',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.EBSByteBalance%', legend: 'Byte Balance' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10488', module: 'DBM', title: 'EBS IO Balance', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: '%',
    description: 'EBS I/O balance for gp2 volumes — depletion causes IOPS throttling',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-ebs-io-balance',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.EBSIOBalance%', legend: 'IO Balance' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10489', module: 'DBM', title: 'Transaction Commits & Rollbacks', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ops/s',
    description: 'Commit and rollback rates — high rollback rate may indicate application errors',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-txn-commit-roll',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.ComCommit', legend: 'Commits' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.ComRollback', legend: 'Rollbacks' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10490', module: 'DBM', title: 'Table Lock Wait & Deadlocks', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'waits/s',
    description: 'Table-level lock waits and deadlocks — deadlocks require application-level handling',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-lock-waits',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.TableLocksWaited', legend: 'Lock Waits' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.TableLocksImmediate', legend: 'Lock Immediate' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbDeadlocks', legend: 'Deadlocks' },
    ],
    toggleable: true,
  },
];
