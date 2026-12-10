import type { GraphDefinition } from "../types";

export const SIN_USE_RESOURCES_GRAPHS: GraphDefinition[] = [
  {
    graphId: "SIN10001",
    module: "SIN",
    title: "CPU Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "cores",
    description: "CPU usage (milliCores) summed across the service's pods",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.container.cpu_usage' AND namespace = $namespace GROUP BY app",
        legendFormat: "CPU (mCores)",
        seriesKey: "app",
      },
    ],
    view: "monitoring/service-intelligence/index.vue",
    position: "resources-use-charts",
    toggleable: false,
  },
  {
    graphId: "SIN10002",
    module: "SIN",
    title: "Memory Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "Mi",
    description: "Memory usage (Mi) summed across the service's pods",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.container.memory_usage' AND namespace = $namespace GROUP BY app",
        legendFormat: "Memory (Mi)",
        seriesKey: "app",
      },
    ],
    view: "monitoring/service-intelligence/index.vue",
    position: "resources-use-charts",
    toggleable: false,
  },
  {
    graphId: "SIN10003",
    module: "SIN",
    title: "Disk Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "Mi",
    description: "Ephemeral storage used (Mi) summed across the service's pods",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.ephemeral_storage.used' AND namespace = $namespace GROUP BY app",
        legendFormat: "Disk (Mi)",
        seriesKey: "app",
      },
    ],
    view: "monitoring/service-intelligence/index.vue",
    position: "resources-use-charts",
    toggleable: false,
  },
  {
    graphId: "SIN10004",
    module: "SIN",
    title: "Network I/O",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "B/s",
    description: "Network I/O (bytes/sec) summed across the service's pods",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.network.io' AND namespace = $namespace GROUP BY app",
        legendFormat: "Network (B/s)",
        seriesKey: "app",
      },
    ],
    view: "monitoring/service-intelligence/index.vue",
    position: "resources-use-charts",
    toggleable: false,
  },
];
