import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_AURORA_AURORA_GLOBAL_DB_GRAPHS: GraphDefinition[] = [
  // ─── Aurora Global DB ───────────────────────────────────────────────
  {
    graphId: 'DBM11554',
    module: 'DBM',
    title: 'Global DB Replication Lag (All Regions)',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ms',
    description: 'Replication lag across all global database secondary clusters',
    dataSource: 'db_aurora_global_database',
    view: 'db-monitoring/aws-rds-aurora/GlobalDatabase.vue',
    position: 'aurora-global-lag-all',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.global.replication_lag_ms', legend: 'Lag', legendFormat: '{{region}}', seriesKey: 'region' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11555',
    module: 'DBM',
    title: 'Global DB Volume Delay',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ms',
    description: 'Storage replication delay between primary and secondary regions',
    dataSource: 'db_aurora_global_database',
    view: 'db-monitoring/aws-rds-aurora/GlobalDatabase.vue',
    position: 'aurora-global-volume-delay',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.global.volume_replication_delay_ms', legend: 'Volume Delay', legendFormat: '{{region}}', seriesKey: 'region' },
    ],
    toggleable: false,
  },

];
