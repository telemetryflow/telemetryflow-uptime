import type { AiContextDef } from "./types";

export const operationsContexts = [
  { contextType: "alerts", module: "operations", label: "Alerts", icon: "mdi:bell-alert", description: "Analyze alert patterns and incidents", enabled: true },
  { contextType: "alert-rules", module: "operations", label: "Alert Rules", icon: "mdi:bell-cog", description: "Manage and analyze alert rule configurations", enabled: true },
  { contextType: "alert-rule-templates", module: "operations", label: "Alert Rule Templates", icon: "mdi:file-cog-outline", description: "Analyze and manage reusable alert rule templates", enabled: true },
  { contextType: "incidents", module: "operations", label: "Incidents", icon: "mdi:alert-octagon", description: "Analyze incident timelines, severity, impact, and MTTR", enabled: true },
  { contextType: "operations-events", module: "operations", label: "Operations Events", icon: "mdi:calendar-clock", description: "Analyze operational events, deployments, and change activity", enabled: true, aliases: "operations events deployment change" },
  { contextType: "rca-reports", module: "operations", label: "RCA Reports", icon: "mdi:file-search-outline", description: "Analyze root-cause analysis reports and contributing factors", enabled: true, aliases: "rca root cause analysis" },
  { contextType: "postmortems", module: "operations", label: "Postmortems", icon: "mdi:clipboard-text-clock", description: "Analyze postmortems, action items, and recurring failure themes", enabled: true },
  { contextType: "deployment-tracking", module: "operations", label: "Deployments", icon: "mdi:rocket-launch", description: "Analyze deployment frequency, success rate, failed and rolled-back deploys, and DORA signals", enabled: true, aliases: "deployment deploy release pipeline dora rollout" },
  { contextType: "error-tracking", module: "operations", label: "Error Tracking", icon: "mdi:bug", description: "Analyze grouped exceptions (Issues), severity levels, triage states, and affected services", enabled: true, aliases: "error tracking issues exceptions errors sentry" },
  { contextType: "uptime", module: "operations", label: "Uptime", icon: "mdi:check-circle", description: "Analyze availability and SLA", enabled: true },
  { contextType: "status-page", module: "operations", label: "Status Page", icon: "mdi:clipboard-text", description: "Analyze incidents and status", enabled: true },
] as const satisfies readonly AiContextDef[];
