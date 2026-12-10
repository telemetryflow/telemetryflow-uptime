import type { GraphDefinition } from '../types';

export const DBM_MARIADB_QUERY_CACHE_GRAPHS: GraphDefinition[] = [
  // ─── Query Cache (DBM11116–DBM11121) ───────────────────────────────────────
  {
    graphId: 'DBM11116',
    module: 'DBM',
    title: 'Query Cache Hit Ratio',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ratio',
    description: 'MariaDB query cache hit ratio over time',
    dataSource: 'queryCache.timeSeries.hitRatio',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.qcache.hit_ratio' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'Query Cache Hit Ratio',
        seriesKey: 'hit_ratio',
      },
    ],
    view: 'db-monitoring/mysql/components/QueryCacheSection.vue',
    position: 'mariadb-query-cache',
    toggleable: true,
  },
  {
    graphId: 'DBM11117',
    module: 'DBM',
    title: 'Query Cache Hits vs Inserts',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'operations',
    description: 'Query cache hits and inserts rate over time',
    dataSource: 'queryCache.timeSeries.hitsInserts',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name IN ('db.mysql.qcache.hits', 'db.mysql.qcache.inserts') AND instance_id = {instanceId} AGGREGATE rate(value_float)",
        legendFormat: '{{metric_name}}',
        seriesKey: 'metric_name',
      },
    ],
    view: 'db-monitoring/mysql/components/QueryCacheSection.vue',
    position: 'mariadb-query-cache',
    toggleable: true,
  },
  {
    graphId: 'DBM11118',
    module: 'DBM',
    title: 'Query Cache Low-Memory Prunes',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'prunes',
    description: 'Query cache entries pruned due to low memory',
    dataSource: 'queryCache.timeSeries.lowmemPrunes',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.qcache.lowmem_prunes' AND instance_id = {instanceId} AGGREGATE rate(value_float)",
        legendFormat: 'Low-Memory Prunes',
        seriesKey: 'lowmem_prunes',
      },
    ],
    view: 'db-monitoring/mysql/components/QueryCacheSection.vue',
    position: 'mariadb-query-cache',
    toggleable: true,
  },
  {
    graphId: 'DBM11119',
    module: 'DBM',
    title: 'Query Cache Not Cached Queries',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'queries',
    description: 'Queries that could not be cached over time',
    dataSource: 'queryCache.timeSeries.notCached',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.qcache.not_cached' AND instance_id = {instanceId} AGGREGATE rate(value_float)",
        legendFormat: 'Not Cached',
        seriesKey: 'not_cached',
      },
    ],
    view: 'db-monitoring/mysql/components/QueryCacheSection.vue',
    position: 'mariadb-query-cache',
    toggleable: true,
  },
  {
    graphId: 'DBM11120',
    module: 'DBM',
    title: 'Query Cache Fragmentation',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ratio',
    description: 'Query cache fragmentation level over time',
    dataSource: 'queryCache.timeSeries.fragmentation',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.qcache.fragmentation' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'Fragmentation',
        seriesKey: 'fragmentation',
      },
    ],
    view: 'db-monitoring/mysql/components/QueryCacheSection.vue',
    position: 'mariadb-query-cache',
    toggleable: true,
  },
  {
    graphId: 'DBM11121',
    module: 'DBM',
    title: 'Query Cache Free Memory & Queries in Cache',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'bytes',
    description: 'Query cache free memory and number of queries stored',
    dataSource: 'queryCache.timeSeries.freeMemoryAndQueries',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.qcache.free_memory' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'Free Memory',
        seriesKey: 'free_memory',
      },
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.qcache.queries_in_cache' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'Queries in Cache',
        seriesKey: 'queries_in_cache',
      },
    ],
    view: 'db-monitoring/mysql/components/QueryCacheSection.vue',
    position: 'mariadb-query-cache',
    toggleable: true,
  },

];
