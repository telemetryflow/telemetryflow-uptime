export * from "./QueryUptime.handler";
export * from "./QueryStatusPage.handler";
export * from "./QueryServiceMap.handler";
export * from "./QueryNetworkMap.handler";

// Import all handlers for module registration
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
import {
  QueryServicesHandler,
  GetServiceByIdHandler,
  QueryServiceDependenciesHandler,
  GetServiceMapHandler,
  GetServiceTopologyHandler,
  GetTraceDependenciesHandler,
  GetServiceTraceMetricsHandler,
  GetServiceApplicationsHandler,
  GetServiceApplicationTrendsHandler,
} from "./QueryServiceMap.handler";
import {
  QueryNetworkNodesHandler,
  GetNetworkNodeByIdHandler,
  QueryNetworkConnectionsHandler,
  GetNetworkMapHandler,
  GetNetworkTopologyHandler,
  GetNetworkFlowHandler,
} from "./QueryNetworkMap.handler";

export const MonitoringQueryHandlers = [
  // Uptime
  QueryUptimeMonitorsHandler,
  GetUptimeMonitorByIdHandler,
  GetUptimeMonitorStatsHandler,
  GetUptimeMonitorChecksHandler,
  GetUptimeMonitorDailyStatsHandler,
  GetUptimeMonitorHourlyStatsHandler,
  GetUptimeMonitorSSLTrendHandler,
  GetUptimeSSLSummaryHandler,
  // Status Page
  QueryStatusPagesHandler,
  GetStatusPageByIdHandler,
  QueryIncidentsHandler,
  GetIncidentByIdHandler,
  // Service Map
  QueryServicesHandler,
  GetServiceByIdHandler,
  QueryServiceDependenciesHandler,
  GetServiceMapHandler,
  GetServiceTopologyHandler,
  GetTraceDependenciesHandler,
  GetServiceTraceMetricsHandler,
  GetServiceApplicationsHandler,
  GetServiceApplicationTrendsHandler,
  // Network Map
  QueryNetworkNodesHandler,
  GetNetworkNodeByIdHandler,
  QueryNetworkConnectionsHandler,
  GetNetworkMapHandler,
  GetNetworkTopologyHandler,
  GetNetworkFlowHandler,
];
