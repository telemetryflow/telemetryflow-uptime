import type { GraphDefinition } from '../types';

export const DBM_MARIADB_AUDIT_PLUGIN_GRAPHS: GraphDefinition[] = [
  // ─── Audit Plugin (DBM11125–DBM11130) ──────────────────────────────────────
  {
    graphId: 'DBM11125',
    module: 'DBM',
    title: 'Audit Event Rate',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'events/sec',
    description: 'MariaDB audit plugin event throughput over time',
    dataSource: 'audit.timeSeries.eventRate',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name IN ('db.mysql.audit.events', 'db.mysql.audit.events_written') AND instance_id = {instanceId} AGGREGATE rate(value_float)",
        legendFormat: '{{metric_name}}',
        seriesKey: 'metric_name',
      },
    ],
    view: 'db-monitoring/mysql/components/AuditSection.vue',
    position: 'mariadb-audit',
    toggleable: true,
  },
  {
    graphId: 'DBM11126',
    module: 'DBM',
    title: 'Audit Events Filtered',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'events',
    description: 'Audit events filtered out by plugin rules over time',
    dataSource: 'audit.timeSeries.eventsFiltered',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.audit.events_filtered' AND instance_id = {instanceId} AGGREGATE rate(value_float)",
        legendFormat: 'Events Filtered',
        seriesKey: 'events_filtered',
      },
    ],
    view: 'db-monitoring/mysql/components/AuditSection.vue',
    position: 'mariadb-audit',
    toggleable: true,
  },
  {
    graphId: 'DBM11127',
    module: 'DBM',
    title: 'Audit Events Lost',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'events',
    description: 'Audit events lost due to buffer overflow or errors',
    dataSource: 'audit.timeSeries.eventsLost',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.audit.events_lost' AND instance_id = {instanceId} AGGREGATE rate(value_float)",
        legendFormat: 'Events Lost',
        seriesKey: 'events_lost',
      },
    ],
    view: 'db-monitoring/mysql/components/AuditSection.vue',
    position: 'mariadb-audit',
    toggleable: true,
  },
  {
    graphId: 'DBM11128',
    module: 'DBM',
    title: 'Audit Events Written',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'events',
    description: 'Audit events successfully written to log over time',
    dataSource: 'audit.timeSeries.eventsWritten',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.audit.events_written' AND instance_id = {instanceId} AGGREGATE rate(value_float)",
        legendFormat: 'Events Written',
        seriesKey: 'events_written',
      },
    ],
    view: 'db-monitoring/mysql/components/AuditSection.vue',
    position: 'mariadb-audit',
    toggleable: true,
  },
  {
    graphId: 'DBM11129',
    module: 'DBM',
    title: 'Audit Log Size Growth',
    component: 'TimeSeriesChart',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'bytes',
    description: 'MariaDB audit log file size over time',
    dataSource: 'audit.timeSeries.logSize',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name = 'db.mysql.audit.log_size' AND instance_id = {instanceId} AGGREGATE avg(value_float)",
        legendFormat: 'Log Size',
        seriesKey: 'log_size',
      },
    ],
    view: 'db-monitoring/mysql/components/AuditSection.vue',
    position: 'mariadb-audit',
    toggleable: true,
  },
  {
    graphId: 'DBM11130',
    module: 'DBM',
    title: 'Audit Plugin Summary',
    component: 'TimeSeriesChart',
    chartType: 'donut',
    signalType: 'metrics',
    unit: 'events',
    description: 'Breakdown of audit events: written vs filtered vs lost',
    dataSource: 'audit.summary.eventBreakdown',
    defaultQueries: [
      {
        dialect: 'tfql',
        expression:
          "FETCH db_mysql_metrics WHERE metric_name IN ('db.mysql.audit.events_written', 'db.mysql.audit.events_filtered', 'db.mysql.audit.events_lost') AND instance_id = {instanceId} AGGREGATE sum(value_float)",
        legendFormat: '{{metric_name}}',
        seriesKey: 'metric_name',
      },
    ],
    view: 'db-monitoring/mysql/components/AuditSection.vue',
    position: 'mariadb-audit',
    toggleable: true,
  },
];
