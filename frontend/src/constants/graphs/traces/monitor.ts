import type { GraphDefinition } from "../types";

export const TRC_MONITOR_GRAPHS: GraphDefinition[] = [

  // ── Trace Monitor (RED metrics) ──────────────────────────────────────────────
  {
    graphId: "TRC10014",
    module: "TRC",
    title: "Latency (Duration)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "ms",
    description:
      "Trace latency percentiles (P50, P75, P90, P95, P99) and average over time",
    dataSource: "trace_monitor_latency",
    defaultQueries: [
      {
        dialect: "promql",
        expression:
          'histogram_quantile(0.5, sum(rate(trace_duration_ms_bucket[$__rate_interval])) by (le))',
        legendFormat: "P50",
        seriesKey: "le",
      },
      {
        dialect: "promql",
        expression:
          'histogram_quantile(0.75, sum(rate(trace_duration_ms_bucket[$__rate_interval])) by (le))',
        legendFormat: "P75",
        seriesKey: "le",
      },
      {
        dialect: "promql",
        expression:
          'histogram_quantile(0.9, sum(rate(trace_duration_ms_bucket[$__rate_interval])) by (le))',
        legendFormat: "P90",
        seriesKey: "le",
      },
      {
        dialect: "promql",
        expression:
          'histogram_quantile(0.95, sum(rate(trace_duration_ms_bucket[$__rate_interval])) by (le))',
        legendFormat: "P95",
        seriesKey: "le",
      },
      {
        dialect: "promql",
        expression:
          'histogram_quantile(0.99, sum(rate(trace_duration_ms_bucket[$__rate_interval])) by (le))',
        legendFormat: "P99",
        seriesKey: "le",
      },
    ],
    view: "telemetry/traces/components/TraceMonitorTab.vue",
    position: "monitor-row-col1",
    toggleable: true,
  },
  {
    graphId: "TRC10015",
    module: "TRC",
    title: "Error Rate",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "%",
    description: "Trace error rate percentage over time",
    dataSource: "trace_monitor_error_rate",
    defaultQueries: [
      {
        dialect: "promql",
        expression:
          'sum(rate(traces_total{status_code="ERROR"}[$__rate_interval])) / sum(rate(traces_total[$__rate_interval])) * 100',
        legendFormat: "Error Rate",
        seriesKey: "__name__",
      },
    ],
    view: "telemetry/traces/components/TraceMonitorTab.vue",
    position: "monitor-row-col2",
    toggleable: true,
  },
  {
    graphId: "TRC10016",
    module: "TRC",
    title: "Request Rate",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "req/s",
    description: "Trace request rate (requests per second) over time",
    dataSource: "trace_monitor_request_rate",
    defaultQueries: [
      {
        dialect: "promql",
        expression:
          "sum(rate(traces_total[$__rate_interval]))",
        legendFormat: "Request Rate",
        seriesKey: "__name__",
      },
    ],
    view: "telemetry/traces/components/TraceMonitorTab.vue",
    position: "monitor-row-col3",
    toggleable: true,
  },
  {
    graphId: "TRC10020",
    module: "TRC",
    title: "Operation Latency (p99)",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "ms",
    description: "P99 latency over time for the selected operation.",
    dataSource: "traces",
    defaultQueries: [{ dialect: "promql", expression: "histogram_quantile(0.99, sum(rate(span_duration_seconds_bucket{operation='$op'}[5m])) by (le))" }],
    view: "telemetry/traces/components/TraceOperationDetailDrawer.vue",
    position: "monitor",
    toggleable: true,
  },
  {
    graphId: "TRC10021",
    module: "TRC",
    title: "Operation Error Rate",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "%",
    description: "Error-span ratio over time for the selected operation.",
    dataSource: "traces",
    defaultQueries: [{ dialect: "promql", expression: "sum(rate(spans_total{operation='$op',status='error'}[5m])) / sum(rate(spans_total{operation='$op'}[5m])) * 100" }],
    view: "telemetry/traces/components/TraceOperationDetailDrawer.vue",
    position: "monitor",
    toggleable: true,
  },
  {
    graphId: "TRC10022",
    module: "TRC",
    title: "Operation Request Rate",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "req/s",
    description: "Span throughput over time for the selected operation.",
    dataSource: "traces",
    defaultQueries: [{ dialect: "promql", expression: "sum(rate(spans_total{operation='$op'}[5m]))" }],
    view: "telemetry/traces/components/TraceOperationDetailDrawer.vue",
    position: "monitor",
    toggleable: true,
  },
];
