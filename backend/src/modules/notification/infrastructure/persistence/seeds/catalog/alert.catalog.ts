import type { CatalogEntry } from "./types";

/** Alert feature-module email templates. */
export const ALERT_TEMPLATES: CatalogEntry[] = [
  {
    key: "alert-notification", name: "Alert Notification", category: "alert", channel: "email",
    subject: "[{{appName}}] Alert Notification",
    variables: ["alertTitle", "alertRuleName", "description", "severity", "severityColor", "severityClass", "statusLabel", "currentValue", "threshold", "startsAt", "endsAt", "labelsFormatted", "fingerprint", "alertLink"],
    enabled: true, isDefault: true, timesSent: 3771, lastSentHoursAgo: 1,
  },
  {
    key: "metrics-alert", name: "Metrics Alert", category: "alert", channel: "email",
    subject: "[{{appName}}] Metric Alert",
    variables: ["alertTitle", "alertRuleName", "metricName", "currentValue", "threshold", "unit", "severity", "severityColor", "statusLabel", "service", "environment", "description", "startsAt", "dashboardLink", "alertLink"],
    enabled: true, isDefault: false, timesSent: 2187, lastSentHoursAgo: 2,
  },
  {
    key: "logs-alert", name: "Logs Alert", category: "alert", channel: "email",
    subject: "[{{appName}}] Log Alert",
    variables: ["alertTitle", "alertRuleName", "logQuery", "matchCount", "threshold", "severity", "severityColor", "statusLabel", "service", "environment", "sampleMessage", "startsAt", "logsLink", "alertLink"],
    enabled: true, isDefault: false, timesSent: 1043, lastSentHoursAgo: 4,
  },
  {
    key: "traces-alert", name: "Traces Alert", category: "alert", channel: "email",
    subject: "[{{appName}}] Trace Alert",
    variables: ["alertTitle", "alertRuleName", "operation", "service", "p95Latency", "errorRate", "threshold", "severity", "severityColor", "statusLabel", "environment", "startsAt", "traceLink", "alertLink"],
    enabled: true, isDefault: false, timesSent: 756, lastSentHoursAgo: 5,
  },
  {
    key: "postmortem-draft", name: "Postmortem Draft", category: "alert", channel: "email",
    subject: "[{{appName}}] Postmortem draft ready for review",
    variables: ["incidentTitle", "summary", "detection", "response", "severity", "severityColor", "severityClass", "statusLabel", "firedAt", "reviewLink"],
    enabled: true, isDefault: false, timesSent: 47, lastSentHoursAgo: 26,
  },
  {
    key: "rca-completed", name: "RCA Completed", category: "alert", channel: "email",
    subject: "[{{appName}}] Root cause analysis completed",
    variables: ["incidentTitle", "analysisType", "model", "excerpt", "severity", "severityColor", "severityClass", "statusLabel", "firedAt", "reviewLink"],
    enabled: true, isDefault: false, timesSent: 33, lastSentHoursAgo: 52,
  },
];
