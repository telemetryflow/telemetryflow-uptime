/**
 * Alerts Helpers Export
 */

// Notification Templates
export {
  AlertState,
  ThemeColors,
  getThemeColor,
  getStatusEmoji,
  getSeverityEmoji,
  formatEmailNotification,
  formatSlackNotification,
  formatMSTeamsNotification,
  formatZoomNotification,
  formatTelegramNotification,
  formatOpsGenieNotification,
  formatPagerDutyNotification,
  formatWebhookNotification,
  formatNotificationByType,
  generatePreviewData,
  getTemplatePreview,
} from "./notification-templates";
export type {
  AlertStateType,
  AlertNotificationData,
  EmailNotificationPayload,
  SlackNotificationPayload,
  MSTeamsNotificationPayload,
  ZoomNotificationPayload,
  TelegramNotificationPayload,
  OpsGenieNotificationPayload,
  PagerDutyNotificationPayload,
  WebhookNotificationPayload,
} from "./notification-templates";

// Rules Library (Uptime / SSL-TLS / Status Page templates)
export * from "./rules-library";
