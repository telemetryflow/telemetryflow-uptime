import type { CatalogEntry } from "./types";

/** Uptime feature-module email templates. */
export const UPTIME_TEMPLATES: CatalogEntry[] = [
  {
    key: "uptime-down", name: "Uptime Down", category: "uptime", channel: "email",
    subject: "[{{appName}}] Monitor DOWN",
    variables: ["monitorName", "monitorUrl", "statusCode", "responseTime", "region", "downSince", "errorMessage", "monitorLink"],
    enabled: true, isDefault: true, timesSent: 918, lastSentHoursAgo: 3,
  },
  {
    key: "uptime-up", name: "Uptime Up", category: "uptime", channel: "email",
    subject: "[{{appName}}] Monitor Recovered",
    variables: ["monitorName", "monitorUrl", "statusCode", "responseTime", "region", "recoveredAt", "downtimeDuration", "monitorLink"],
    enabled: true, isDefault: false, timesSent: 904, lastSentHoursAgo: 6,
  },
  {
    key: "uptime-report", name: "Uptime Report", category: "uptime", channel: "email",
    subject: "[{{appName}}] Organization Uptime Report",
    variables: ["organizationName", "periodRange", "overallUptimeDisplay", "monitorCount", "upCount", "degradedCount", "downCount", "avgResponseTime", "reportLink"],
    enabled: true, isDefault: false, timesSent: 61, lastSentHoursAgo: 120,
  },
];
