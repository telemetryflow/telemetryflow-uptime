import type { GraphDefinition } from "../types";

export const SIN_CORRELATION_GRAPHS: GraphDefinition[] = [
  // ── Correlation chart ───────────────────────────────────────────────────────
  {
    graphId: "SIN10030",
    module: "SIN",
    title: "Log Severity Distribution",
    component: "BarChart",
    chartType: "bar",
    signalType: "logs",
    unit: "count",
    description:
      "Count of correlated logs bucketed by OTEL severity level (fatal/error/warn/info/debug/trace) for the selected service.",
    dataSource: "logs",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH logs WHERE service_name = '{{service}}' | STATS count() BY severity_bucket(severity_number)",
        legendFormat: "{{severity_bucket}}",
        seriesKey: "severity_bucket",
      },
    ],
    view: "monitoring/service-intelligence/components/correlation/SinCorrelationCharts.vue",
    position: "correlation-charts",
    toggleable: false,
  },
  // ── Cross-signal correlation overlay (Correlation hub) ──────────────────────
  {
    graphId: "SIN10031",
    module: "SIN",
    title: "Cross-Signal Correlation Overlay",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "mixed",
    unit: "%",
    description:
      "Every correlated signal for the selected entity — Traces (request rate / error rate / latency), Infra (CPU / memory / disk, agent-collected), Network I/O, and Logs (volume / error-log rate) — min-max normalized to 0..100 and overlaid on one shared time axis so co-movement is visible at a glance. Composed client-side from the existing RED/USE, Resources, and correlated-logs endpoints; no single backing query.",
    dataSource: "composed",
    defaultQueries: [
      {
        dialect: "none",
        expression:
          "Composed in the frontend: normalize(getServiceRedUse.timeSeries ∪ getServiceResources.trends ∪ logCounts(correlated logs)) onto a shared time grid.",
      },
    ],
    view: "monitoring/service-intelligence/components/correlation/CorrelationOverlaySection.vue",
    position: "correlation-overlay",
    toggleable: false,
  },
];
