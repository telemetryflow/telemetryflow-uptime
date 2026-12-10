import {
  QueryUptimeMonitorsHandler,
  GetUptimeMonitorByIdHandler,
  GetUptimeMonitorStatsHandler,
  GetUptimeMonitorChecksHandler,
  GetUptimeMonitorDailyStatsHandler,
  GetUptimeMonitorHourlyStatsHandler,
  GetUptimeMonitorSSLTrendHandler,
  GetUptimeSSLSummaryHandler,
} from "./QueryUptime.handler";
import {
  QueryStatusPagesHandler,
  GetStatusPageByIdHandler,
  QueryIncidentsHandler,
  GetIncidentByIdHandler,
} from "./QueryStatusPage.handler";

export * from "./QueryUptime.handler";
export * from "./QueryStatusPage.handler";

/** Read-side (CQRS query) handlers for the Uptime module. */
export const UptimeQueryHandlers = [
  QueryUptimeMonitorsHandler,
  GetUptimeMonitorByIdHandler,
  GetUptimeMonitorStatsHandler,
  GetUptimeMonitorChecksHandler,
  GetUptimeMonitorDailyStatsHandler,
  GetUptimeMonitorHourlyStatsHandler,
  GetUptimeMonitorSSLTrendHandler,
  GetUptimeSSLSummaryHandler,
];

/** Read-side (CQRS query) handlers for the Status Page module. */
export const StatusPageQueryHandlers = [
  QueryStatusPagesHandler,
  GetStatusPageByIdHandler,
  QueryIncidentsHandler,
  GetIncidentByIdHandler,
];
