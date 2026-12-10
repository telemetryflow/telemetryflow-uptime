import type { GraphDefinition } from '../types';

export const DBM_SQLITE3_INTEGRITY_CONFIG_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Integrity & Configuration (DBM11025–DBM11028)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM11025',
    module: 'DBM',
    title: 'Integrity Check Status',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: '',
    description: 'Integrity check result over time (status label: PASS, FAIL, ERROR)',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-integrity',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.integrity{status="PASS"}', legend: 'Pass' },
      { dialect: 'tfql', expression: 'db.sqlite3.integrity{status="FAIL"}', legend: 'Fail' },
      { dialect: 'tfql', expression: 'db.sqlite3.integrity{status="ERROR"}', legend: 'Error' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11026',
    module: 'DBM',
    title: 'Integrity Check Duration',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ms',
    description: 'Time taken for integrity check execution',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-integrity-duration',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.integrity.duration_ms', legend: 'Duration' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11027',
    module: 'DBM',
    title: 'Schema Version',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: '',
    description: 'Database schema version (PRAGMA schema_version)',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-schema-version',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.page.schema_version', legend: 'Schema Version' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11028',
    module: 'DBM',
    title: 'Data Version',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: '',
    description: 'Database data version counter (PRAGMA data_version)',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-data-version',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.page.data_version', legend: 'Data Version' },
    ],
    toggleable: true,
  },
];
