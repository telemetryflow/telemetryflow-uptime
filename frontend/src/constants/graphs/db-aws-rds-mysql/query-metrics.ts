import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_MYSQL_QUERY_METRICS_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Query Metrics (DBM10477–DBM10482)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM10477', module: 'DBM', title: 'Queries Per Second', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'qps',
    description: 'Total queries executed per second',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-qps',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.Queries', legend: 'Queries/s' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.QPS', legend: 'QPS' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM10478', module: 'DBM', title: 'Slow Queries', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'queries',
    description: 'Slow query count — queries exceeding long_query_time threshold',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-slow-queries',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.SlowQueries', legend: 'Slow Queries' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM10479', module: 'DBM', title: 'Query Throughput', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ops/s',
    description: 'Command throughput breakdown by type (select, insert, update, delete)',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-cmd-throughput',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.ComSelect', legend: 'SELECT' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.ComInsert', legend: 'INSERT' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.ComUpdate', legend: 'UPDATE' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.ComDelete', legend: 'DELETE' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.ComReplace', legend: 'REPLACE' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10480', module: 'DBM', title: 'Handler Operations', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ops/s',
    description: 'Handler read and write operations — high read_rnd_next signals table scan overhead',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-handler',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.HandlerReadKey', legend: 'Read Key' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.HandlerReadRndNext', legend: 'Read Rnd Next' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.HandlerReadFirst', legend: 'Read First' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.HandlerWrite', legend: 'Write' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10481', module: 'DBM', title: 'Sort Operations', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ops/s',
    description: 'Sort merge passes, scan, range, and rows — merge passes indicate insufficient sort_buffer_size',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-sort',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.SortMergePasses', legend: 'Merge Passes' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.SortRows', legend: 'Sort Rows' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.SortRange', legend: 'Sort Range' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.SortScan', legend: 'Sort Scan' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM10482', module: 'DBM', title: 'Open Tables & Files', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'count',
    description: 'Open tables, files, and streams — approaching table_open_cache limit indicates tuning need',
    dataSource: 'db_rds_mysql_metrics', view: 'db-monitoring/aws-rds-mysql/InstanceDetailView.vue', position: 'rds-mysql-open-tables',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.mysql.OpenTables', legend: 'Open Tables' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.OpenedTables', legend: 'Opened Tables' },
      { dialect: 'tfql', expression: 'aws.rds.mysql.OpenFiles', legend: 'Open Files' },
    ],
    toggleable: true,
  },
];
