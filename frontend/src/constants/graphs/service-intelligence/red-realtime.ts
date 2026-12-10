import type { GraphDefinition } from "../types";

export const SIN_RED_REALTIME_GRAPHS: GraphDefinition[] = [
  // ── Phase 3 — RED realtime charts (SIN10005-7) ────────────────────────────
  // Series come from GetServiceTraceMetricsQuery (ClickHouse traces). Empty /
  // zero-baseline when the SERVICEMAP_RED_FROM_TRACES flag or L7 trace data is
  // absent — never fabricated.
  {
    graphId: "SIN10005",
    module: "SIN",
    title: "Request Rate",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "req/min",
    description: "Request rate (req/min) over time, from service traces",
    dataSource: "traces",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE service_name = $service | RATE BY 15m",
        legendFormat: "Requests (req/min)",
        seriesKey: "service",
      },
    ],
    view: "monitoring/service-intelligence/index.vue",
    position: "reduse-red-charts",
    toggleable: false,
  },
  {
    graphId: "SIN10006",
    module: "SIN",
    title: "Error Rate",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "%",
    description: "Error rate (%) over time, from service traces",
    dataSource: "traces",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE service_name = $service AND status_code = 'ERROR' | RATE BY 15m",
        legendFormat: "Errors (%)",
        seriesKey: "service",
      },
    ],
    view: "monitoring/service-intelligence/index.vue",
    position: "reduse-red-charts",
    toggleable: false,
  },
  {
    graphId: "SIN10007",
    module: "SIN",
    title: "Latency",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "ms",
    description: "Average request latency (ms) over time, from service traces",
    dataSource: "traces",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE service_name = $service | AVG(duration_ms) BY 15m",
        legendFormat: "Avg latency (ms)",
        seriesKey: "service",
      },
    ],
    view: "monitoring/service-intelligence/index.vue",
    position: "reduse-red-charts",
    toggleable: false,
  },
];
