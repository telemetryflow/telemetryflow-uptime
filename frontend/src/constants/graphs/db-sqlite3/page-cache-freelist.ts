import type { GraphDefinition } from '../types';

export const DBM_SQLITE3_PAGE_CACHE_FREELIST_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Page Cache & Freelist Detail (DBM11014–DBM11017)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM11014',
    module: 'DBM',
    title: 'Cache Size Configuration',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'pages',
    description: 'Configured page cache size (PRAGMA cache_size)',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-cache-size',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.page.cache_size', legend: 'Cache Size' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11015',
    module: 'DBM',
    title: 'Memory-Mapped I/O Size',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'bytes',
    description: 'Memory-mapped I/O size configuration (PRAGMA mmap_size)',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-mmap-size',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.page.mmap_size', legend: 'mmap Size' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11016',
    module: 'DBM',
    title: 'Page Utilization Breakdown',
    component: 'RegistryGraphPanel',
    chartType: 'stacked-area',
    signalType: 'metrics',
    unit: 'pages',
    description: 'Active vs freelist pages showing fragmentation',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-page-breakdown',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.page.count - db.sqlite3.freelist.count', legend: 'Active Pages' },
      { dialect: 'tfql', expression: 'db.sqlite3.freelist.count', legend: 'Freelist Pages' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11017',
    module: 'DBM',
    title: 'Auto-Vacuum Status',
    component: 'RegistryGraphPanel',
    chartType: 'stat',
    signalType: 'metrics',
    unit: '',
    description: 'Auto-vacuum mode (0=none, 1=full, 2=incremental)',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-auto-vacuum',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.page.auto_vacuum', legend: 'Auto-Vacuum' },
    ],
    toggleable: true,
  },

];
