import type { GraphDefinition } from '../types';

export const DBM_MARIADB_ARIA_ENGINE_GRAPHS: GraphDefinition[] = [
  // ─── Aria Engine (DBM11101–DBM11105) ───────────────────────────────────────
  {
    graphId: 'DBM11101',
    module: 'DBM',
    title: 'Aria Pagecache Blocks Usage',
    component: 'TimeSeriesChart',
    chartType: 'stacked-area',
    signalType: 'metrics',
    unit: 'blocks',
    description: 'Aria pagecache blocks used vs unused over time',
    dataSource: 'aria.timeSeries.pagecacheBlocks',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name IN ('db.mysql.aria.pagecache.blocks_used', 'db.mysql.aria.pagecache.blocks_unused') AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: '{{metric_name}}',
        seriesKey: 'metric_name',
      },
    ],
    view: 'db-monitoring/mysql/components/AriaEngineSection.vue',
    position: 'mariadb-aria',
    toggleable: true,
  },
  {
    graphId: 'DBM11102',
    module: 'DBM',
    title: 'Aria Pagecache Not Flushed',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'blocks',
    description: 'Aria pagecache blocks not flushed to disk',
    dataSource: 'aria.timeSeries.pagecacheNotFlushed',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.aria.pagecache.blocks_not_flushed' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'Not Flushed Blocks',
        seriesKey: 'blocks_not_flushed',
      },
    ],
    view: 'db-monitoring/mysql/components/AriaEngineSection.vue',
    position: 'mariadb-aria',
    toggleable: true,
  },
  {
    graphId: 'DBM11103',
    module: 'DBM',
    title: 'Aria Pagecache Hit Ratio',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ratio',
    description: 'MariaDB Aria engine pagecache hit ratio over time',
    dataSource: 'aria.timeSeries.pagecacheHitRatio',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.aria.pagecache.hit_ratio' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'Aria Pagecache Hit Ratio',
        seriesKey: 'pagecache_hit_ratio',
      },
    ],
    view: 'db-monitoring/mysql/components/AriaEngineSection.vue',
    position: 'mariadb-aria',
    toggleable: true,
  },
  {
    graphId: 'DBM11104',
    module: 'DBM',
    title: 'Aria Pagecache Activity',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'operations',
    description: 'Aria pagecache read and write operations over time',
    dataSource: 'aria.timeSeries.pagecacheActivity',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name LIKE 'db.mysql.aria.pagecache.%' AND metric_name NOT LIKE '%hit_ratio%' AND metric_name NOT LIKE '%blocks%' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: '{{metric_name}}',
        seriesKey: 'metric_name',
      },
    ],
    view: 'db-monitoring/mysql/components/AriaEngineSection.vue',
    position: 'mariadb-aria',
    toggleable: true,
  },
  {
    graphId: 'DBM11105',
    module: 'DBM',
    title: 'Aria Pagecache Summary',
    component: 'TimeSeriesChart',
    chartType: 'gauge',
    signalType: 'metrics',
    unit: 'ratio',
    description: 'Current Aria pagecache hit ratio as a gauge',
    dataSource: 'aria.gauge.pagecacheHitRatio',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.aria.pagecache.hit_ratio' AND instance_id = {instanceId} AGGREGATE latest(value_float)",
        legendFormat: 'Hit Ratio',
        seriesKey: 'hit_ratio',
      },
    ],
    view: 'db-monitoring/mysql/components/AriaEngineSection.vue',
    position: 'mariadb-aria',
    toggleable: true,
  },

];
