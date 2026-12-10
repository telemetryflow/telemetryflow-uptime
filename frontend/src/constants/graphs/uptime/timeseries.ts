import type { GraphDefinition } from "../types";

export const UPT_TIMESERIES_GRAPHS: GraphDefinition[] = [
  // UPT Row — Time Series Graphs (UPT10017–UPT10018)
  {
    graphId: "UPT10017",
    module: "UPT",
    title: "Response Time Trend (per URL)",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "uptime",
    unit: "ms",
    description: "Average response time over time per monitor URL",
    dataSource:
      "getHourlyStats(monitorId) → avgResponseTimeMs per hour (success only, else 0)",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH uptime_checks_1h WHERE monitor_id = '{{monitor_id}}' AGGREGATE avgMerge(avg_response_time) AS avg_response_time_ms GROUP BY monitor_id INTERVAL {{interval}}",
        legend: "Avg Response Time (ms)",
        legendFormat: "{{monitor_id}}",
        seriesKey: "monitor_id",
      },
      {
        dialect: "clickhouse",
        expression:
          "SELECT hour, avgMerge(avg_response_time) AS avg_response_time_ms FROM {{db}}.uptime_checks_1h WHERE monitor_id = '{{monitor_id}}' GROUP BY hour ORDER BY hour ASC",
        legendFormat: "{{monitor_id}}",
        seriesKey: "monitor_id",
      },
    ],
    view: "monitoring/uptime/components/UptimeGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
  {
    graphId: "UPT10018",
    module: "UPT",
    title: "SSL Days Remaining (per URL)",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "uptime",
    unit: "days",
    description: "Current SSL certificate days remaining per HTTPS monitor",
    dataSource:
      "getSSLTrend(monitorId) → latest min_ssl_days_remaining per monitor from uptime_checks",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT monitor_id, any(monitor_name) AS monitor_name, min(ssl_days_remaining) AS ssl_days FROM {{db}}.uptime_checks WHERE organization_id = '{{org_id}}' AND checked_at >= now() - INTERVAL 24 HOUR AND ssl_days_remaining >= 0 GROUP BY monitor_id",
        legendFormat: "{{monitor_id}}",
        seriesKey: "monitor_id",
      },
    ],
    view: "monitoring/uptime/components/UptimeGraphs.vue",
    position: "graphs",
    toggleable: true,
  },
];
