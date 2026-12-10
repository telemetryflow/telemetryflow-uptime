import type { CatalogEntry } from "./types";

/** Security feature-module email templates. */
export const SECURITY_TEMPLATES: CatalogEntry[] = [
  {
    key: "login-notification", name: "Login Notification", category: "security", channel: "email",
    subject: "New sign-in to your {{appName}} account",
    variables: ["firstName", "lastName", "browser", "os", "deviceInfo", "location", "ipAddress", "timestamp", "secureAccountLink"],
    enabled: true, isDefault: false, timesSent: 2043, lastSentHoursAgo: 1,
  },
  {
    key: "login-anomaly", name: "Login Anomaly", category: "security", channel: "email",
    subject: "Unusual sign-in detected on your {{appName}} account",
    variables: ["firstName", "lastName", "anomalyReason", "riskLevel", "riskColor", "browser", "os", "deviceInfo", "location", "previousLocation", "ipAddress", "timestamp", "secureAccountLink"],
    enabled: true, isDefault: false, timesSent: 311, lastSentHoursAgo: 8,
  },
  {
    key: "new-login-location", name: "New Login Location", category: "security", channel: "email",
    subject: "New login to your {{appName}} account",
    variables: ["firstName", "lastName", "deviceInfo", "location", "ipAddress", "time", "secureAccountLink", "sessionsLink"],
    enabled: true, isDefault: false, timesSent: 1322, lastSentHoursAgo: 2,
  },
  {
    key: "security-alert", name: "Security Alert", category: "security", channel: "email",
    subject: "Security alert for your {{appName}} account",
    variables: ["firstName", "lastName", "reason", "actionRequired", "secureAccountLink", "supportLink"],
    enabled: true, isDefault: false, timesSent: 356, lastSentHoursAgo: 15,
  },
  {
    key: "account-lockout", name: "Account Lockout", category: "security", channel: "email",
    subject: "Your {{appName}} account has been locked",
    variables: ["firstName", "lastName", "failedAttempts", "reason", "lockedUntil", "ipAddress", "resetLink"],
    enabled: true, isDefault: false, timesSent: 97, lastSentHoursAgo: 65,
  },
  {
    key: "administrator-deactivation", name: "Administrator Deactivation", category: "security", channel: "email",
    subject: "Administrator account deactivated — {{appName}}",
    variables: ["firstName", "lastName", "deactivatedBy", "reason", "timestamp", "supportLink"],
    enabled: true, isDefault: false, timesSent: 22, lastSentHoursAgo: 120,
  },
  {
    key: "api-key-expiring", name: "API Key Expiring", category: "security", channel: "email",
    subject: "[{{appName}}] An API key is expiring soon",
    variables: ["firstName", "lastName", "keyName", "keyPrefix", "expiresAt", "daysRemaining", "rotateLink"],
    enabled: true, isDefault: false, timesSent: 134, lastSentHoursAgo: 36,
  },
];
