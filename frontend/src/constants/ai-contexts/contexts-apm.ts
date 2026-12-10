import type { AiContextDef } from "./types";

// APM trace-view surfaces under /signals/apm/traces/*. The base traces,
// exemplars, correlations, service-map, service-intelligence, RED-monitor and
// dependency-graph contexts live in contexts-telemetry / contexts-service-map;
// these are the distinct trace views (waterfall, flame, logs, alerts).
export const apmContexts = [
  { contextType: "traces-waterfall", module: "apm", label: "Trace Waterfall", icon: "carbon:chart-waterfall", description: "Analyze the trace waterfall: span timeline, critical path, and latency attribution", enabled: true, aliases: "apm trace waterfall span timeline latency critical path" },
  { contextType: "traces-flame", module: "apm", label: "Trace Flamegraph", icon: "carbon:flow", description: "Analyze the trace flamegraph: hot call paths, self-time, and N+1 fan-out", enabled: true, aliases: "apm trace flame flamegraph hotspot self-time" },
  { contextType: "traces-logs", module: "apm", label: "Trace Logs", icon: "carbon:catalog", description: "Analyze logs correlated to a trace by trace_id/span_id and reconstruct the request narrative", enabled: true, aliases: "apm trace logs correlated trace_id span_id" },
  { contextType: "traces-alerts", module: "apm", label: "Trace Alerts", icon: "carbon:warning-hex", description: "Triage trace/RED-based alerts: latency, error-rate, and throughput threshold breaches", enabled: true, aliases: "apm trace alert red latency error rate throughput threshold" },
] as const satisfies readonly AiContextDef[];
