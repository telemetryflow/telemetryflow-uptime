import type { GraphDefinition } from '../types';

export const DBM_MARIADB_COLUMNSTORE_GRAPHS: GraphDefinition[] = [
  // ─── ColumnStore (DBM11106–DBM11109) ───────────────────────────────────────
  {
    graphId: 'DBM11106',
    module: 'DBM',
    title: 'ColumnStore Extent Usage',
    component: 'TimeSeriesChart',
    chartType: 'stacked-area',
    signalType: 'metrics',
    unit: 'extents',
    description: 'ColumnStore total vs used extents over time',
    dataSource: 'columnStore.timeSeries.extentUsage',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name IN ('db.mysql.columnstore.extent.total', 'db.mysql.columnstore.extent.used') AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: '{{metric_name}}',
        seriesKey: 'metric_name',
      },
    ],
    view: 'db-monitoring/mysql/components/ColumnStoreSection.vue',
    position: 'mariadb-columnstore',
    toggleable: true,
  },
  {
    graphId: 'DBM11107',
    module: 'DBM',
    title: 'ColumnStore Extent Utilization',
    component: 'TimeSeriesChart',
    chartType: 'bar',
    signalType: 'metrics',
    unit: 'ratio',
    description: 'MariaDB ColumnStore extent map utilization',
    dataSource: 'columnStore.timeSeries.extentUtilization',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name LIKE 'db.mysql.columnstore.extent.%' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'Extent Utilization',
        seriesKey: 'extent_utilization',
      },
    ],
    view: 'db-monitoring/mysql/components/ColumnStoreSection.vue',
    position: 'mariadb-columnstore',
    toggleable: true,
  },
  {
    graphId: 'DBM11108',
    module: 'DBM',
    title: 'ColumnStore PM Cache Blocks',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'blocks',
    description: 'ColumnStore Performance Module cache blocks used over time',
    dataSource: 'columnStore.timeSeries.pmCacheBlocks',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.columnstore.pm.cache.blocks_used' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'PM Cache Blocks Used',
        seriesKey: 'pm_cache_blocks_used',
      },
    ],
    view: 'db-monitoring/mysql/components/ColumnStoreSection.vue',
    position: 'mariadb-columnstore',
    toggleable: true,
  },
  {
    graphId: 'DBM11109',
    module: 'DBM',
    title: 'ColumnStore PM Cache Hit Ratio',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ratio',
    description: 'MariaDB ColumnStore PM cache hit ratio over time',
    dataSource: 'columnStore.timeSeries.pmCacheHitRatio',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.columnstore.pm.cache.hit_ratio' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'PM Cache Hit Ratio',
        seriesKey: 'pm_cache_hit_ratio',
      },
    ],
    view: 'db-monitoring/mysql/components/ColumnStoreSection.vue',
    position: 'mariadb-columnstore',
    toggleable: true,
  },

];
