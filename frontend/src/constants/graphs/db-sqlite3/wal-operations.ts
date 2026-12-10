import type { GraphDefinition } from '../types';

export const DBM_SQLITE3_WAL_OPERATIONS_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // WAL Operations Detail (DBM11018–DBM11021)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM11018',
    module: 'DBM',
    title: 'WAL Auto-Checkpoint Threshold',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'frames',
    description: 'WAL auto-checkpoint threshold in frames',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-wal-autocheckpoint',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.page.wal_autocheckpoint', legend: 'Checkpoint Threshold' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11019',
    module: 'DBM',
    title: 'WAL vs Database Size',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'bytes',
    description: 'WAL file size relative to main database file',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-wal-ratio',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.file.size', legend: 'Database' },
      { dialect: 'tfql', expression: 'db.sqlite3.wal.size', legend: 'WAL' },
      { dialect: 'tfql', expression: 'db.sqlite3.file.shm_size', legend: 'SHM' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11020',
    module: 'DBM',
    title: 'Busy Timeout Configuration',
    component: 'RegistryGraphPanel',
    chartType: 'stat',
    signalType: 'metrics',
    unit: 'ms',
    description: 'Configured busy timeout for lock contention (PRAGMA busy_timeout)',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-busy-timeout',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.page.busy_timeout', legend: 'Timeout' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11021',
    module: 'DBM',
    title: 'Lock Contention Rate',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ops/s',
    description: 'Busy handler invocation rate indicating lock contention frequency',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-contention-rate',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rate(db.sqlite3.busy.count[5m])', legend: 'Contention Rate' },
    ],
    toggleable: true,
  },

];
