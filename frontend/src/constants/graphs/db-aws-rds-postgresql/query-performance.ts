import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_POSTGRESQL_QUERY_PERFORMANCE_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Query Performance (DBM11421–DBM11424)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM11421', module: 'DBM', title: 'Database Load (PI)', component: 'RegistryGraphPanel',
    chartType: 'stacked-area', signalType: 'metrics', unit: 'avg active sessions',
    description: 'Database load by wait event type (requires Performance Insights)',
    dataSource: 'db_rds_postgresql_pi_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-pi-load',
    defaultQueries: [{ dialect: 'tfql', expression: 'pi.db.load.avg', legend: '{{dimensionValue}}', seriesKey: 'dimensionValue' }],
    toggleable: false,
  },
  {
    graphId: 'DBM11422', module: 'DBM', title: 'Top SQL by Load', component: 'RegistryGraphPanel',
    chartType: 'bar', signalType: 'metrics', unit: 'avg active sessions',
    description: 'Top SQL queries ranked by average active sessions (requires Performance Insights)',
    dataSource: 'db_rds_postgresql_pi_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-top-sql',
    defaultQueries: [{ dialect: 'tfql', expression: 'pi.top_sql.load', legend: 'Load', legendFormat: '{{queryId}}', seriesKey: 'queryId' }],
    toggleable: false,
  },
  {
    graphId: 'DBM11423', module: 'DBM', title: 'Deadlocks', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'deadlocks',
    description: 'PostgreSQL deadlock count — non-zero values require application-level locking review',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-deadlocks',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.postgresql.Deadlocks', legend: 'Deadlocks' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11424', module: 'DBM', title: 'Block I/O Wait Time', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ms',
    description: 'Time spent waiting on block I/O — high values indicate storage bottlenecks',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-block-io',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.postgresql.BlkReadTime', legend: 'Read Wait' },
      { dialect: 'tfql', expression: 'aws.rds.postgresql.BlkWriteTime', legend: 'Write Wait' },
    ],
    toggleable: true,
  },
];
