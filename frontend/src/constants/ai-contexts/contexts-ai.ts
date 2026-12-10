import type { AiContextDef } from "./types";

export const aiContexts = [
  { contextType: "ai-agents", module: "ai", label: "AI Agents", icon: "mdi:robot-outline", description: "Analyze AI agent configuration, runs, and automation outcomes", enabled: true, aliases: "ai agent automation assistant" },
  { contextType: "anomaly-detection", module: "ai", label: "Anomaly Detection", icon: "mdi:alert-circle-outline", description: "Analyze detected anomalies and perform root cause analysis", enabled: true },
  // navIcon differs from the icon→i-mdi-* derivation (kept from the legacy getContextIcon map).
  { contextType: "corrective-maintenance", module: "ai", label: "Corrective Maintenance", icon: "mdi:wrench-outline", navIcon: "i-mdi-tools", description: "Generate and manage LLM-powered remediation plans", enabled: true },
  { contextType: "predictive-maintenance", module: "ai", label: "Predictive Maintenance", icon: "mdi:chart-timeline-variant", description: "Analyze resource forecasts and failure probability predictions", enabled: true },
  { contextType: "cost-optimization", module: "ai", label: "Cost Optimization", icon: "mdi:currency-usd", description: "Analyze multi-cloud costs, budgets, and optimization recommendations", enabled: true },
] as const satisfies readonly AiContextDef[];
