import type { GraphDefinition } from '../types';

export const DBM_SQLITE3_FILE_STORAGE_DETAIL_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // File & Storage Detail (DBM11009–DBM11013)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM11009',
    module: 'DBM',
    title: 'Database File Sizes',
    component: 'RegistryGraphPanel',
    chartType: 'stacked-area',
    signalType: 'metrics',
    unit: 'bytes',
    description: 'Database, WAL, and shared-memory file sizes over time',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-file-sizes',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.file.size', legend: 'Database' },
      { dialect: 'tfql', expression: 'db.sqlite3.file.wal_size', legend: 'WAL File' },
      { dialect: 'tfql', expression: 'db.sqlite3.file.shm_size', legend: 'SHM File' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11010',
    module: 'DBM',
    title: 'Effective vs Actual Size',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'bytes',
    description: 'Effective database size (page_count * page_size) compared to on-disk file size',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-effective-size',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.file.effective_size', legend: 'Effective Size' },
      { dialect: 'tfql', expression: 'db.sqlite3.file.size', legend: 'Actual Size' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11011',
    module: 'DBM',
    title: 'WAL File Size',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'bytes',
    description: 'Write-ahead log file size trend',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-wal-size',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.wal.size', legend: 'WAL Size' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11012',
    module: 'DBM',
    title: 'Page Size',
    component: 'RegistryGraphPanel',
    chartType: 'stat',
    signalType: 'metrics',
    unit: 'bytes',
    description: 'Database page size (PRAGMA page_size)',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-page-size',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.page.size', legend: 'Page Size' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11013',
    module: 'DBM',
    title: 'Freelist Pages',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'pages',
    description: 'Number of pages on the freelist awaiting reuse',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-freelist',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.freelist.count', legend: 'Freelist Pages' },
      { dialect: 'tfql', expression: 'db.sqlite3.page.count', legend: 'Total Pages' },
    ],
    toggleable: true,
  },

];
