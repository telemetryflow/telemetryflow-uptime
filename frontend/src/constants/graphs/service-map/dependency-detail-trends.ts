import type { GraphDefinition } from "../types";

export const SVM_DEPENDENCY_DETAIL_TREND_GRAPHS: GraphDefinition[] = [
  // ── Dependency Graph detail drawer — RED trend mini-charts (AGT10013) ─────────
  {
    graphId: "SVM10921",
    module: "SVM",
    title: "Service Request Rate",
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
        legendFormat: "Request Rate",
        seriesKey: "service_name",
      },
    ],
    view: "monitoring/service-map/dependency-graph-components/ServiceMapDetailDrawer.vue",
    position: "dependency-detail-request-rate",
    toggleable: false,
  },
  {
    graphId: "SVM10922",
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
    view: "monitoring/service-map/dependency-graph-components/ServiceMapDetailDrawer.vue",
    position: "dependency-detail-error-rate",
    toggleable: false,
  },
  {
    graphId: "SVM10923",
    module: "SVM",
    title: "Service Latency",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms",
    description:
      "Latency (avg/p99) for the selected service over the chosen time range.",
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
    view: "monitoring/service-map/dependency-graph-components/ServiceMapDetailDrawer.vue",
    position: "dependency-detail-latency",
    toggleable: false,
  },
];
