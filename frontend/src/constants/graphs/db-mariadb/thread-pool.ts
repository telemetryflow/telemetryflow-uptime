import type { GraphDefinition } from '../types';

export const DBM_MARIADB_THREAD_POOL_GRAPHS: GraphDefinition[] = [
  // ─── Thread Pool (DBM11110–DBM11115) ───────────────────────────────────────
  {
    graphId: 'DBM11110',
    module: 'DBM',
    title: 'Thread Pool Active / Idle Threads',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'threads',
    description: 'Thread pool active and idle thread counts over time',
    dataSource: 'threadPool.timeSeries.activeIdleThreads',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name IN ('db.mysql.threadpool.active_threads', 'db.mysql.threadpool.idle_threads') AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: '{{metric_name}}',
        seriesKey: 'metric_name',
      },
    ],
    view: 'db-monitoring/mysql/components/ThreadPoolSection.vue',
    position: 'mariadb-thread-pool',
    toggleable: true,
  },
  {
    graphId: 'DBM11111',
    module: 'DBM',
    title: 'Thread Pool Total Threads',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'threads',
    description: 'Total threads managed by the MariaDB thread pool',
    dataSource: 'threadPool.timeSeries.totalThreads',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.threadpool.threads' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'Total Threads',
        seriesKey: 'threads',
      },
    ],
    view: 'db-monitoring/mysql/components/ThreadPoolSection.vue',
    position: 'mariadb-thread-pool',
    toggleable: true,
  },
  {
    graphId: 'DBM11112',
    module: 'DBM',
    title: 'Thread Pool Queue Depth',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'count',
    description: 'MariaDB thread pool queue depth over time',
    dataSource: 'threadPool.timeSeries.queues',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.threadpool.queues' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'Queue Depth',
        seriesKey: 'queues',
      },
    ],
    view: 'db-monitoring/mysql/components/ThreadPoolSection.vue',
    position: 'mariadb-thread-pool',
    toggleable: true,
  },
  {
    graphId: 'DBM11113',
    module: 'DBM',
    title: 'Thread Pool Waits & Overflows',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'events',
    description: 'Thread pool wait events and overflow count over time',
    dataSource: 'threadPool.timeSeries.waitsOverflows',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name IN ('db.mysql.threadpool.waits', 'db.mysql.threadpool.overflows') AND instance_id = {instanceId} AGGREGATE rate(value_float)",
        legendFormat: '{{metric_name}}',
        seriesKey: 'metric_name',
      },
    ],
    view: 'db-monitoring/mysql/components/ThreadPoolSection.vue',
    position: 'mariadb-thread-pool',
    toggleable: true,
  },
  {
    graphId: 'DBM11114',
    module: 'DBM',
    title: 'Thread Pool High-Priority Threads',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'threads',
    description: 'High-priority thread activity in the MariaDB thread pool',
    dataSource: 'threadPool.timeSeries.highPrioThreads',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name IN ('db.mysql.threadpool.high_prio_active', 'db.mysql.threadpool.high_prio_idle') AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: '{{metric_name}}',
        seriesKey: 'metric_name',
      },
    ],
    view: 'db-monitoring/mysql/components/ThreadPoolSection.vue',
    position: 'mariadb-thread-pool',
    toggleable: true,
  },
  {
    graphId: 'DBM11115',
    module: 'DBM',
    title: 'Thread Pool Utilization',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ratio',
    description: 'MariaDB thread pool utilization over time',
    dataSource: 'threadPool.timeSeries.utilization',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.threadpool.utilization' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'Thread Pool Utilization',
        seriesKey: 'utilization',
      },
    ],
    view: 'db-monitoring/mysql/components/ThreadPoolSection.vue',
    position: 'mariadb-thread-pool',
    toggleable: true,
  },

];
