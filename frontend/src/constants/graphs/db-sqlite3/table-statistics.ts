import type { GraphDefinition } from '../types';

export const DBM_SQLITE3_TABLE_STATISTICS_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Table Statistics Detail (DBM11022–DBM11024)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM11022',
    module: 'DBM',
    title: 'Table Row Counts',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'rows',
    description: 'Approximate row counts per table (MAX(rowid))',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-table-rows',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.table.approx_rows', legendFormat: '{{table_name}} Rows', seriesKey: 'table_name' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11023',
    module: 'DBM',
    title: 'Table Page Usage',
    component: 'RegistryGraphPanel',
    chartType: 'stacked-area',
    signalType: 'metrics',
    unit: 'pages',
    description: 'Page allocation per table from dbstat',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-table-pages',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.table.page_count', legendFormat: '{{table_name}}', seriesKey: 'table_name' },
    ],
    toggleable: true,
  },
  {
    graphId: 'DBM11024',
    module: 'DBM',
    title: 'Table Space Waste',
    component: 'RegistryGraphPanel',
    chartType: 'bar',
    signalType: 'metrics',
    unit: '%',
    description: 'Unused space percentage per table indicating fragmentation',
    dataSource: 'db_sqlite3_metrics',
    view: 'db-monitoring/sqlite3/Sqlite3InstanceDetailView.vue',
    position: 'sqlite3-table-waste',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.sqlite3.table.unused_pct', legendFormat: '{{table_name}}', seriesKey: 'table_name' },
    ],
    toggleable: true,
  },

];
