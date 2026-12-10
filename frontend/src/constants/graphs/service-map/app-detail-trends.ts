import type { GraphDefinition } from "../types";

export const SVM_APP_DETAIL_TREND_GRAPHS: GraphDefinition[] = [
  // ── Application Detail resource trends (2×2 mini charts) ──────────────────────
  {
    graphId: "SVM10911",
    module: "SVM",
    title: "Application CPU Usage",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "mC",
    description: "CPU usage (millicores) for the selected application over time",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.cpu.usage' AND app = '{{name}}' AND namespace = '{{namespace}}' AGGREGATE avg(value) INTERVAL {{interval}}",
        legendFormat: "CPU Usage",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/service-map/ApplicationDetailPanel.vue",
    position: "app-detail-cpu",
    toggleable: false,
  },
  {
    graphId: "SVM10912",
    module: "SVM",
    title: "Application Memory Usage",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "MiB",
    description: "Memory usage (MiB) for the selected application over time",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.memory.usage' AND app = '{{name}}' AND namespace = '{{namespace}}' AGGREGATE avg(value) INTERVAL {{interval}}",
        legendFormat: "Memory Usage",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/service-map/ApplicationDetailPanel.vue",
    position: "app-detail-memory",
    toggleable: false,
  },
  {
    graphId: "SVM10913",
    module: "SVM",
    title: "Application Disk Used",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "MiB",
    description: "Disk used (MiB) for the selected application over time",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.ephemeral_storage.used' AND app = '{{name}}' AND namespace = '{{namespace}}' AGGREGATE avg(value) INTERVAL {{interval}}",
        legendFormat: "Disk Used",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/service-map/ApplicationDetailPanel.vue",
    position: "app-detail-disk",
    toggleable: false,
  },
  {
    graphId: "SVM10914",
    module: "SVM",
    title: "Application Network I/O",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "B/s",
    description: "Network I/O (bytes/sec) for the selected application over time",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.network.io' AND app = '{{name}}' AND namespace = '{{namespace}}' AGGREGATE avg(value) INTERVAL {{interval}}",
        legendFormat: "Network I/O",
        seriesKey: "__name__",
      },
    ],
    view: "monitoring/service-map/ApplicationDetailPanel.vue",
    position: "app-detail-network",
    toggleable: false,
  },
];
