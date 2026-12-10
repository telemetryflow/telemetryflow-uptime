import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_AURORA_BINARY_LOG_GRAPHS: GraphDefinition[] = [
  // ─── Binary Log ─────────────────────────────────────────────────────
  {
    graphId: 'DBM11544',
    module: 'DBM',
    title: 'Binary Log Disk Usage',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'GB',
    description: 'Disk space used by binary log files',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-binlog-disk',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora_mysql.Binlog_disk_use', legend: 'Binlog Disk (GB)' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11545',
    module: 'DBM',
    title: 'Binary Log Position',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'count',
    description: 'Binary log file position (replication coordination)',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-binlog-position',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora_mysql.Binlog_position', legend: 'Binlog Pos' },
    ],
    toggleable: false,
  },

];
