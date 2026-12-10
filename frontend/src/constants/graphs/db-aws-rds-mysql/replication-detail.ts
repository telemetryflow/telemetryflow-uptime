import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_MYSQL_REPLICATION_DETAIL_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Replication Detail (DBM10471–DBM10476)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM10471', module: 'DBM', title: 'Binlog Disk Usage', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'bytes',
    description: 'Binary log disk usage — monitor to prevent storage exhaustion',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-binlog-disk',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.BinLogDiskUsage', legend: 'Binlog Size' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10472', module: 'DBM', title: 'Replica Lag Minimum', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'seconds',
    description: 'Minimum observed replication lag across replicas',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-replica-lag-min',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.ReplicaLagMinimum', legend: 'Min Lag' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10473', module: 'DBM', title: 'Active Transactions', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'transactions',
    description: 'Current active transactions — spikes indicate heavy write workload',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-active-txn',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.ActiveTransactions', legend: 'Active Txns' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10474', module: 'DBM', title: 'Thread Activity', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'threads',
    description: 'MySQL threads connected, running, and created',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-threads',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.ThreadsConnected', legend: 'Connected' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.ThreadsRunning', legend: 'Running' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.ThreadsCreated', legend: 'Created' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10475', module: 'DBM', title: 'Created Temp Tables', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'tables/s',
    description: 'Rate of temp table creation on disk vs memory — high disk rate signals tuning need',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-temp-tables',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.CreatedTmpTables', legend: 'Memory' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.CreatedTmpDiskTables', legend: 'Disk' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.CreatedTmpFiles', legend: 'Files' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10476', module: 'DBM', title: 'Select Full Join / Scan', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ops/s',
    description: 'Full table scans and full joins — indicate missing indexes or suboptimal queries',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-full-scan-join',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.SelectFullJoin', legend: 'Full Joins' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.SelectFullScan', legend: 'Full Scans' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.SelectScan', legend: 'Select Scans' },
    ],
    toggleable: true,
  },
];
