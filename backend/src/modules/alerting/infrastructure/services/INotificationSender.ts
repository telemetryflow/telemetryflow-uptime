export const NOTIFICATION_SENDER = Symbol("NOTIFICATION_SENDER");

/**
 * Structured alert tag carried in the notification payload. Mirrors the domain
 * AlertTag value object ({ key, value, category }).
 */
export interface AlertNotificationTag {
  key: string;
  value: string;
  category?: string;
}

/**
 * Structured response policy reference carried in the notification payload.
 */
export interface AlertNotificationPolicy {
  name: string;
  description?: string;
  runbookUrl?: string;
}

export interface AlertNotification {
  alertInstanceId: string;
  alertRuleId: string;
  alertRuleName: string;
  severity: string;
  /** Response priority (P1-P5). */
  priority?: string;
  status: "firing" | "resolved";
  title: string;
  description: string;
  /** Short human caption shown alongside the title. */
  caption?: string;
  /** The triggering query string (snapshot of the rule query at fire time). */
  query?: string;
  /** Query language for the query (promql, tfql, condition, ...). */
  queryLanguage?: string;
  currentValue: number;
  threshold: number;
  labels: Record<string, string>;
  annotations: Record<string, string>;
  /** Comprehensive, categorized metadata tags. */
  tags?: AlertNotificationTag[];
  /** Resources impacted by the alert. */
  impactedResources?: string[];
  /** Response policy reference (name/description/runbookUrl). */
  policy?: AlertNotificationPolicy;
  /** Public URL to the generated snapshot image artifact. */
  snapshotUrl?: string;
  /** Inline SVG content of the snapshot (for email/webhook embedding). */
  snapshotSvg?: string;
  /** When the snapshot artifact was generated. */
  snapshotGeneratedAt?: Date;
  startsAt: Date;
  endsAt?: Date;
  organizationId: string;
  fingerprint: string;
}

export interface NotificationChannelConfig {
  // Email configuration
  email?: {
    recipients: string[];
    cc?: string[];
    bcc?: string[];
    subject?: string;
    smtpHost?: string;
    smtpPort?: number;
    smtpUser?: string;
    smtpPassword?: string;
    smtpSecure?: boolean;
    fromName?: string;
    fromEmail?: string;
  };
  // Slack configuration
  slack?: {
    webhookUrl: string;
    channel?: string;
    username?: string;
    iconEmoji?: string;
  };
  // Discord configuration
  discord?: {
    webhookUrl: string;
    username?: string;
    avatarUrl?: string;
    embedColor?: number;
    mentionRoles?: string[];
  };
  // Microsoft Teams configuration
  msteams?: {
    webhookUrl: string;
    title?: string;
  };
  // Zoom configuration
  zoom?: {
    webhookUrl: string;
    authToken?: string;
    botJid?: string;
    headers?: Record<string, string>;
  };
  // Telegram configuration
  telegram?: {
    botToken: string;
    chatId: string;
    parseMode?: "HTML" | "Markdown" | "MarkdownV2";
    disableNotification?: boolean;
  };
  // Webhook configuration
  webhook?: {
    url: string;
    method?: "POST" | "PUT" | "PATCH" | "GET";
    contentType?: "json" | "form" | "text";
    headers?: Record<string, string>;
    authType?: "none" | "basic" | "bearer" | "apikey";
    authToken?: string;
    basicAuth?: {
      username: string;
      password: string;
    };
    apiKey?: {
      header: string;
      value: string;
    };
    signingSecret?: string;
    signingHeader?: string;
    bodyTemplate?: string;
    retryCount?: number;
  };
  // PagerDuty configuration
  pagerduty?: {
    integrationKey: string;
    severity?: "critical" | "error" | "warning" | "info";
  };
  // OpsGenie configuration
  opsgenie?: {
    apiKey: string;
    apiUrl?: string;
    priority?: "P1" | "P2" | "P3" | "P4" | "P5";
  };
  // ServiceNow (ITSM) configuration
  servicenow?: {
    instanceUrl: string;
    username: string;
    password: string;
    tableName?: string;
    assignmentGroup?: string;
    callerId?: string;
    /** Default impact 1=High 2=Medium 3=Low (urgency derived from severity). */
    impact?: "1" | "2" | "3";
  };
  // JIRA / Jira Service Management (ITSM) configuration
  jira?: {
    baseUrl: string;
    email: string;
    apiToken: string;
    projectKey: string;
    issueType?: string;
    resolveTransition?: string;
    labels?: string[];
  };
  // Legacy teams config (deprecated, use msteams)
  teams?: {
    webhookUrl: string;
  };
}

export interface SendNotificationResult {
  success: boolean;
  channelId: string;
  channelType: string;
  error?: string;
  response?: unknown;
}

export interface INotificationSender {
  send(
    channelType: string,
    config: NotificationChannelConfig,
    notification: AlertNotification,
  ): Promise<SendNotificationResult>;

  sendToMultipleChannels(
    channels: Array<{
      type: string;
      config: NotificationChannelConfig;
      id: string;
    }>,
    notification: AlertNotification,
  ): Promise<SendNotificationResult[]>;
}
