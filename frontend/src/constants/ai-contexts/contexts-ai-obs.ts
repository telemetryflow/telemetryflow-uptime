import type { AiContextDef } from "./types";

// AI Observability — LLM & agent telemetry surfaces under /signals/ai-obs.
export const aiObsContexts = [
  { contextType: "ai-obs-traces", module: "ai-obs", label: "AI Traces", icon: "carbon:chart-relationship", description: "Analyze LLM/agent traces and spans: latency, tokens, model attribution, and errors", enabled: true, aliases: "ai obs observability llm agent trace span genai openinference otel" },
  { contextType: "ai-obs-metrics", module: "ai-obs", label: "AI Metrics", icon: "carbon:meter", description: "Analyze LLM usage: call volume, token throughput, cost, latency percentiles, and error rate by model/provider", enabled: true, aliases: "ai obs llm metrics token cost latency model provider" },
  { contextType: "ai-obs-flame", module: "ai-obs", label: "AI Flamegraph", icon: "carbon:flow", description: "Analyze the span flamegraph of a trace: critical path, self-time, and where latency is spent", enabled: true, aliases: "ai obs llm flame flamegraph span timeline critical path latency" },
  { contextType: "ai-obs-playground", module: "ai-obs", label: "AI Playground", icon: "carbon:machine-learning-model", description: "Compare model responses side by side: latency, tokens, cost, and output quality", enabled: true, aliases: "ai obs llm playground compare model prompt byollm" },
  { contextType: "ai-obs-datasets", module: "ai-obs", label: "AI Datasets", icon: "carbon:data-table", description: "Analyze evaluation datasets and examples captured from real traces", enabled: true, aliases: "ai obs llm dataset examples evaluation curation" },
  { contextType: "ai-obs-evaluations", module: "ai-obs", label: "AI Evaluations", icon: "carbon:scales", description: "Analyze LLM-as-a-Judge eval scores, pass rates, and experiment regressions", enabled: true, aliases: "ai obs llm evaluation eval judge score experiment quality" },
  { contextType: "ai-obs-monitors", module: "ai-obs", label: "AI Monitors", icon: "carbon:warning-alt", description: "Triage AI monitor findings: quality drift, cost/latency breaches, and error spikes", enabled: true, aliases: "ai obs llm monitor finding drift alert quality cost" },
  { contextType: "ai-obs-agents", module: "ai-obs", label: "AI Agents", icon: "carbon:bot", description: "Analyze the agent registry: registered agents, models, tools, activity, cost, and health", enabled: true, aliases: "ai obs llm agent registry registered inventory" },
] as const satisfies readonly AiContextDef[];
