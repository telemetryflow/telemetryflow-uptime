import type { AiContextDef } from "./types";

export const operationsContexts = [
  { contextType: "alerts", module: "operations", label: "Alerts", icon: "mdi:bell-alert", description: "Analyze alert patterns and incidents", enabled: true },
  { contextType: "alert-rules", module: "operations", label: "Alert Rules", icon: "mdi:bell-cog", description: "Manage and analyze alert rule configurations", enabled: true },
  { contextType: "alert-rule-templates", module: "operations", label: "Alert Rule Templates", icon: "mdi:file-cog-outline", description: "Analyze and manage reusable alert rule templates", enabled: true },
  { contextType: "uptime", module: "operations", label: "Uptime", icon: "mdi:check-circle", description: "Analyze availability and SLA", enabled: true },
  { contextType: "status-page", module: "operations", label: "Status Page", icon: "mdi:clipboard-text", description: "Analyze incidents and status", enabled: true },
] as const satisfies readonly AiContextDef[];
