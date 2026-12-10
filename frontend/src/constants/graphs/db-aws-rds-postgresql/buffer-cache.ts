import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_POSTGRESQL_BUFFER_CACHE_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Buffer Cache & Memory (DBM11413–DBM11416)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM11413', module: 'DBM', title: 'Buffer Cache Hit Ratio', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: '%',
    description: 'Buffer cache hit ratio — low values indicate need for larger shared_buffers',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-cache-hit',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.postgresql.BufferCacheHitRatio', legend: 'Hit Ratio' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11414', module: 'DBM', title: 'Free Local Storage', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'bytes',
    description: 'Free local storage on the RDS PostgreSQL instance — temporary space for sorts and joins',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-free-local',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.FreeLocalStorage', legend: 'Free Local Storage' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11415', module: 'DBM', title: 'Swap Usage', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'bytes',
    description: 'Swap space usage — non-zero swap indicates memory pressure',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-swap',
    defaultQueries: [{ dialect: 'tfql', expression: 'rds.SwapUsage', legend: 'Swap' }],
    toggleable: false,
  },
  {
    graphId: 'DBM11416', module: 'DBM', title: 'Burst Balance', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: '%',
    description: 'EBS burst balance for gp2/gp3 volumes — low balance throttles I/O',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-burst-balance',
    defaultQueries: [{ dialect: 'tfql', expression: 'rds.BurstBalance', legend: 'Burst Balance' }],
    toggleable: true,
  },
];
