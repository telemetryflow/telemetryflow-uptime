import type { GraphDefinition } from '../types';

export const DBM_MARIADB_SPIDER_ENGINE_GRAPHS: GraphDefinition[] = [
  // ─── Spider Engine (DBM11122–DBM11124) ─────────────────────────────────────
  {
    graphId: 'DBM11122',
    module: 'DBM',
    title: 'Spider Connection Pool Usage',
    component: 'TimeSeriesChart',
    chartType: 'stacked-area',
    signalType: 'metrics',
    unit: 'connections',
    description: 'Spider engine connection pool total vs used connections',
    dataSource: 'spider.timeSeries.connPoolUsage',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name IN ('db.mysql.spider.conn_pool.total', 'db.mysql.spider.conn_pool.used') AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: '{{metric_name}}',
        seriesKey: 'metric_name',
      },
    ],
    view: 'db-monitoring/mysql/components/SpiderSection.vue',
    position: 'mariadb-spider',
    toggleable: true,
  },
  {
    graphId: 'DBM11123',
    module: 'DBM',
    title: 'Spider Link Errors',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'errors',
    description: 'Spider engine backend link errors over time',
    dataSource: 'spider.timeSeries.linkErrors',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.spider.link_errors' AND instance_id = {instanceId} AGGREGATE rate(value_float)",
        legendFormat: 'Link Errors',
        seriesKey: 'link_errors',
      },
    ],
    view: 'db-monitoring/mysql/components/SpiderSection.vue',
    position: 'mariadb-spider',
    toggleable: true,
  },
  {
    graphId: 'DBM11124',
    module: 'DBM',
    title: 'Spider Link Threads Running',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'threads',
    description: 'Spider engine active link threads over time',
    dataSource: 'spider.timeSeries.linkThreadsRunning',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.spider.link_threads_running' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'Link Threads Running',
        seriesKey: 'link_threads_running',
      },
    ],
    view: 'db-monitoring/mysql/components/SpiderSection.vue',
    position: 'mariadb-spider',
    toggleable: true,
  },

];
