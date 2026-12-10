import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_MYSQL_INNODB_DETAIL_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // InnoDB Detail (DBM10463–DBM10470)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM10463', module: 'DBM', title: 'InnoDB Buffer Pool Hit Ratio', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: '%',
    description: 'Buffer pool read hit ratio — low values indicate need for larger buffer pool',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-innodb-bp-hit',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.BufferPoolHitRatio', legend: 'Hit Ratio' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10464', module: 'DBM', title: 'InnoDB Buffer Pool Read Requests', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ops/s',
    description: 'Buffer pool read requests vs reads from disk (high disk reads = cache miss)',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-innodb-bp-reads',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.BufferPoolReadRequests', legend: 'Read Requests' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.BufferPoolReads', legend: 'Disk Reads' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10465', module: 'DBM', title: 'InnoDB Row Operations', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'rows/s',
    description: 'InnoDB row reads, inserts, updates, and deletes per second',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-innodb-rows',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbRowsRead', legend: 'Reads' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbRowsInserted', legend: 'Inserts' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbRowsUpdated', legend: 'Updates' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbRowsDeleted', legend: 'Deletes' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10466', module: 'DBM', title: 'InnoDB Data Reads/Writes', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'bytes/s',
    description: 'InnoDB data read and written bytes per second',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-innodb-data',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbDataRead', legend: 'Data Read' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbDataWritten', legend: 'Data Written' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10467', module: 'DBM', title: 'InnoDB Data Fsyncs', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ops/s',
    description: 'InnoDB fsync calls per second — high rates may indicate I/O bottleneck',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-innodb-fsync',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbDataFsyncs', legend: 'Fsyncs' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10468', module: 'DBM', title: 'InnoDB Doublewrite', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'pages/s',
    description: 'InnoDB doublewrite buffer activity — pages written and waits',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-innodb-dblwr',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbDblwrPagesWritten', legend: 'Pages Written' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbDblwrWrites', legend: 'Doublewrite Ops' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10469', module: 'DBM', title: 'InnoDB Log Activity', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ops/s',
    description: 'InnoDB redo log writes, fsyncs, and waits — critical for write performance',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-innodb-log',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbLogWrites', legend: 'Log Writes' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbLogFsyncs', legend: 'Log Fsyncs' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbOsLogWritten', legend: 'OS Bytes Written' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10470', module: 'DBM', title: 'InnoDB Row Lock Time', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ms',
    description: 'InnoDB row lock time and average row lock wait time',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-innodb-lock-time',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbRowLockTime', legend: 'Total Lock Time' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbRowLockTimeAvg', legend: 'Avg Lock Time' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.InnodbRowLockWaits', legend: 'Lock Waits' },
    ],
    toggleable: true,
  },
];
