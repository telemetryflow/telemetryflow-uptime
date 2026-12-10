import type { AiContextDef } from "./types";

export const telemetryContexts = [
  { contextType: "metrics", module: "telemetry", label: "Metrics", icon: "mdi:chart-line", description: "Analyze metric patterns and anomalies", enabled: true },
  { contextType: "logs", module: "telemetry", label: "Logs", icon: "mdi:text-box-outline", description: "Analyze log patterns and errors", enabled: true },
  { contextType: "traces", module: "telemetry", label: "Traces", icon: "mdi:source-branch", description: "Analyze distributed traces and latency", enabled: true },
  { contextType: "exemplars", module: "telemetry", label: "Exemplars", icon: "mdi:file-document-outline", description: "Analyze trace exemplars", enabled: true },
  { contextType: "correlations", module: "telemetry", label: "Correlations", icon: "mdi:link-variant", description: "Cross-signal correlation analysis", enabled: true },
] as const satisfies readonly AiContextDef[];
