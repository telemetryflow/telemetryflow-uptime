import type { GraphDefinition } from "../types";

export const SIN_SLO_SLA_GRAPHS: GraphDefinition[] = [
  // ── SLO/SLA panel mini trend charts ────────────────────────────────────────
  {
    graphId: "SIN10044",
    module: "SIN",
    title: "Latency (avg)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "ms",
    description: "Trace-derived average request latency (ms) over time.",
    dataSource: "traces",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE service_name = $service GROUP BY time INTERVAL 1m AGG avg(duration_ms)",
        legendFormat: "Avg latency (ms)",
        seriesKey: "service",
      },
    ],
    view: "monitoring/service-intelligence/components/SinSloSlaDetailPanel.vue",
    position: "slo-trends",
    toggleable: false,
  },
  {
    graphId: "SIN10045",
    module: "SIN",
    title: "Request Rate",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "req/min",
    description: "Trace-derived request throughput (req/min) over time.",
    dataSource: "traces",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE service_name = $service GROUP BY time INTERVAL 1m AGG count() * 60",
        legendFormat: "Requests (req/min)",
        seriesKey: "service",
      },
    ],
    view: "monitoring/service-intelligence/components/SinSloSlaDetailPanel.vue",
    position: "slo-trends",
    toggleable: false,
  },
  {
    graphId: "SIN10046",
    module: "SIN",
    title: "Error Rate",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "%",
    description: "Trace-derived error percentage (%) over time.",
    dataSource: "traces",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE service_name = $service GROUP BY time INTERVAL 1m AGG (countIf(status_code='ERROR') / count()) * 100",
        legendFormat: "Errors (%)",
        seriesKey: "service",
      },
    ],
    view: "monitoring/service-intelligence/components/SinSloSlaDetailPanel.vue",
    position: "slo-trends",
    toggleable: false,
  },
  {
    graphId: "SIN10047",
    module: "SIN",
    title: "CPU Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "mCore",
    description: "Aggregate pod CPU (millicores) over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH metrics WHERE metric_name = 'k8s.pod.cpu.usage' AND service_name = $service GROUP BY time INTERVAL 1m AGG sum",
        legendFormat: "{{service_name}}",
        seriesKey: "service_name",
      },
    ],
    view: "monitoring/service-intelligence/components/SinSloSlaDetailPanel.vue",
    position: "slo-trends",
    toggleable: false,
  },
];
