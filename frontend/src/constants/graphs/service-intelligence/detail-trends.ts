import type { GraphDefinition } from "../types";

export const SIN_DETAIL_TRENDS_GRAPHS: GraphDefinition[] = [
  // ── Service Detail panel mini trend charts ─────────────────────────────────
  {
    graphId: "SIN10040",
    module: "SIN",
    title: "CPU Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "mCore",
    description:
      "Aggregate CPU (millicores) consumed by the service's pods over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.cpu.usage' AND namespace = $namespace AND service_name = $service GROUP BY time INTERVAL 1m AGG sum",
        legendFormat: "{{service_name}}",
        seriesKey: "service_name",
      },
    ],
    view: "monitoring/service-intelligence/components/SinServiceDetailPanel.vue",
    position: "detail-trends",
    toggleable: false,
  },
  {
    graphId: "SIN10041",
    module: "SIN",
    title: "Memory Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "Mi",
    description: "Aggregate pod memory working set (Mi) over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.memory.working_set' AND namespace = $namespace AND service_name = $service GROUP BY time INTERVAL 1m AGG sum",
        legendFormat: "{{service_name}}",
        seriesKey: "service_name",
      },
    ],
    view: "monitoring/service-intelligence/components/SinServiceDetailPanel.vue",
    position: "detail-trends",
    toggleable: false,
  },
  {
    graphId: "SIN10042",
    module: "SIN",
    title: "Disk Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "Mi",
    description: "Aggregate pod ephemeral/disk usage (Mi) over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.disk.used' AND namespace = $namespace AND service_name = $service GROUP BY time INTERVAL 1m AGG sum",
        legendFormat: "{{service_name}}",
        seriesKey: "service_name",
      },
    ],
    view: "monitoring/service-intelligence/components/SinServiceDetailPanel.vue",
    position: "detail-trends",
    toggleable: false,
  },
  {
    graphId: "SIN10043",
    module: "SIN",
    title: "Network I/O",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "B/s",
    description: "Aggregate pod network throughput (bytes/sec) over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.network.io' AND namespace = $namespace AND service_name = $service GROUP BY time INTERVAL 1m AGG rate",
        legendFormat: "{{service_name}}",
        seriesKey: "service_name",
      },
    ],
    view: "monitoring/service-intelligence/components/SinServiceDetailPanel.vue",
    position: "detail-trends",
    toggleable: false,
  },
];
