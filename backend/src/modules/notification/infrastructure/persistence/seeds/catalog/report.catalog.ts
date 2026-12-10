import type { CatalogEntry } from "./types";

/** Report feature-module email templates. */
export const REPORT_TEMPLATES: CatalogEntry[] = [
  {
    key: "report-summary", name: "Report Summary", category: "report", channel: "email",
    subject: "[{{appName}}] Report Summary",
    variables: ["firstName", "lastName", "reportTitle", "periodLabel", "periodRange", "uptimePercentage", "incidentCount", "avgResponseTime", "alertCount", "logsIngested", "activeMonitors", "reportLink"],
    enabled: true, isDefault: false, timesSent: 512, lastSentHoursAgo: 18,
  },
  {
    key: "report-daily", name: "Report Daily", category: "report", channel: "email",
    subject: "[{{appName}}] Daily Observability Report",
    variables: ["firstName", "lastName", "periodRange", "generatedAt", "uptimePercentageDisplay", "monitorsUp", "monitorsDegraded", "monitorsDown", "reportLink"],
    enabled: true, isDefault: false, timesSent: 356, lastSentHoursAgo: 12,
  },
  {
    key: "report-weekly", name: "Report Weekly", category: "report", channel: "email",
    subject: "[{{appName}}] Weekly Observability Report",
    variables: ["firstName", "lastName", "periodRange", "generatedAt", "thisWeek", "lastWeek", "changePercent", "incidentCount", "avgResponseTime", "reportLink"],
    enabled: true, isDefault: false, timesSent: 92, lastSentHoursAgo: 90,
  },
  {
    key: "report-monthly", name: "Report Monthly", category: "report", channel: "email",
    subject: "[{{appName}}] Monthly Executive Report",
    variables: ["firstName", "lastName", "periodRange", "generatedAt", "currentMonth", "uptimePercentageDisplay", "slaTarget", "slaActual", "changePercent", "reportLink"],
    enabled: true, isDefault: false, timesSent: 24, lastSentHoursAgo: 240,
  },
];
