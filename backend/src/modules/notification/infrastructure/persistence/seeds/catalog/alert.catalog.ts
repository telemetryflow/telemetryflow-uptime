import type { CatalogEntry } from "./types";

/** Alert feature-module email templates. */
export const ALERT_TEMPLATES: CatalogEntry[] = [
  {
    key: "alert-notification", name: "Alert Notification", category: "alert", channel: "email",
    subject: "[{{appName}}] Alert Notification",
    variables: ["alertTitle", "alertRuleName", "description", "severity", "severityColor", "severityClass", "statusLabel", "currentValue", "threshold", "startsAt", "endsAt", "labelsFormatted", "fingerprint", "alertLink"],
    enabled: true, isDefault: true, timesSent: 3771, lastSentHoursAgo: 1,
  },
];
