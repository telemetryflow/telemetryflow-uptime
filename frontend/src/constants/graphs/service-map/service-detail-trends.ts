import type { GraphDefinition } from "../types";

export const SVM_SERVICE_DETAIL_TREND_GRAPHS: GraphDefinition[] = [
  // ── Service detail drawer — RED + success trend mini-charts (AGT10013) ────────
  // Fed by the REAL per-service metrics endpoint
  // (serviceMapApi.getServiceMetrics → timeSeries{latency,requestRate,errorRate}).
  // No fabrication: empty series render empty charts.
  {
    graphId: "SVM10901",
    module: "SVM",
    title: "Service Error Rate",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "%",
    description:
      "Error percentage for the selected service over the chosen time range.",
    dataSource: "service_map trace timeSeries.errorRate",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE service_name = '{{service}}' AND status = 'error' AGGREGATE rate() INTERVAL {{interval}}",
        legendFormat: "Error Rate",
        seriesKey: "service_name",
      },
    ],
    view: "monitoring/service-map/components/ServiceDetailPanel.vue",
    position: "service-detail-error-rate",
    toggleable: false,
  },
  {
    graphId: "SVM10902",
    module: "SVM",
    title: "Service Latency",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms",
    description:
      "Latency for the selected service over the chosen time range.",
    dataSource: "service_map trace timeSeries.latency",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE service_name = '{{service}}' AGGREGATE avg(duration) INTERVAL {{interval}}",
        legendFormat: "Latency",
        seriesKey: "service_name",
      },
    ],
    view: "monitoring/service-map/components/ServiceDetailPanel.vue",
    position: "service-detail-latency",
    toggleable: false,
  },
  {
    graphId: "SVM10903",
    module: "SVM",
    title: "Service Throughput",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "/min",
    description:
      "Request throughput for the selected service over the chosen time range.",
    dataSource: "service_map trace timeSeries.requestRate",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE service_name = '{{service}}' AGGREGATE rate() INTERVAL {{interval}}",
        legendFormat: "Throughput",
        seriesKey: "service_name",
      },
    ],
    view: "monitoring/service-map/components/ServiceDetailPanel.vue",
    position: "service-detail-throughput",
    toggleable: false,
  },
  {
    graphId: "SVM10904",
    module: "SVM",
    title: "Service Success Rate",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "%",
    description:
      "Success percentage (100 − error rate) derived from the real error-rate series.",
    dataSource: "service_map trace timeSeries.errorRate (derived: 100 − errorRate)",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE service_name = '{{service}}' AGGREGATE (100 - rate(status = 'error')) INTERVAL {{interval}}",
        legendFormat: "Success Rate",
        seriesKey: "service_name",
      },
    ],
    view: "monitoring/service-map/components/ServiceDetailPanel.vue",
    position: "service-detail-success-rate",
    toggleable: false,
  },
];
