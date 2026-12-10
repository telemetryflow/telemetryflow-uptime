/**
 * Notification email template TYPES — enum + per-template variable
 * interfaces + the TemplateVariables union. Split out of EmailService so the
 * category services and the facade share one source of truth.
 */

/**
 * Email Template Types
 */
export enum EmailTemplateType {
  REGISTRATION_VERIFICATION = "registration-verification",
  WELCOME = "welcome",
  PASSWORD_RESET = "password-reset",
  PASSWORD_CHANGED = "password-changed",
  NEW_LOGIN_LOCATION = "new-login-location",
  SECURITY_ALERT = "security-alert",
  EMAIL_OTP = "email-otp",
  ALERT_NOTIFICATION = "alert-notification",
  UPTIME_DOWN = "uptime-down",
  UPTIME_UP = "uptime-up",
  REPORT_SUMMARY = "report-summary",
  SUBSCRIPTION_ACTIVATED = "subscription-activated",
  SUBSCRIPTION_EXPIRING = "subscription-expiring",
  SUBSCRIPTION_EXPIRED = "subscription-expired",
  REPORT_DAILY = "report-daily",
  REPORT_WEEKLY = "report-weekly",
  REPORT_MONTHLY = "report-monthly",
  UPTIME_REPORT = "uptime-report",
  POSTMORTEM_DRAFT = "postmortem-draft",
  RCA_COMPLETED = "rca-completed",
  LOGIN_NOTIFICATION = "login-notification",
  MFA_CONFIRMATION = "mfa-confirmation",
  ACCOUNT_LOCKOUT = "account-lockout",
  PASSWORD_REMINDER = "password-reminder",
  ADMINISTRATOR_DEACTIVATION = "administrator-deactivation",
  LOGIN_ANOMALY = "login-anomaly",
  METRICS_ALERT = "metrics-alert",
  LOGS_ALERT = "logs-alert",
  TRACES_ALERT = "traces-alert",
  USER_INVITATION = "user-invitation",
  API_KEY_EXPIRING = "api-key-expiring",
  PAYMENT_RECEIPT = "payment-receipt",
  PAYMENT_FAILED = "payment-failed",
  TRIAL_ENDING = "trial-ending",
}

/**
 * Template Variables Interfaces
 */
export interface RegistrationVerificationVariables {
  firstName: string;
  lastName: string;
  verificationLink: string;
  expirationHours: number;
}

export interface WelcomeVariables {
  firstName: string;
  lastName: string;
  loginLink: string;
}

export interface PasswordResetVariables {
  firstName: string;
  lastName: string;
  resetLink: string;
  expirationMinutes: number;
}

export interface PasswordChangedVariables {
  firstName: string;
  lastName: string;
  changedAt: string;
  ipAddress: string;
  browserInfo?: string;
}

export interface NewLoginLocationVariables {
  firstName: string;
  lastName: string;
  deviceInfo: string;
  location: string;
  time: string;
  ipAddress: string;
}

export interface SecurityAlertVariables {
  firstName: string;
  lastName: string;
  reason: string;
  actionRequired: string;
  supportLink?: string;
}

export interface LoginNotificationVariables {
  firstName: string;
  lastName: string;
  browser: string;
  os: string;
  deviceInfo: string;
  location: string;
  ipAddress: string;
  timestamp: string;
  secureAccountLink?: string;
}

export interface MfaConfirmationVariables {
  firstName: string;
  lastName: string;
  enabledLabel: string;
  methodLabel: string;
  timestamp: string;
  ipAddress: string;
  secureAccountLink?: string;
}

export interface AccountLockoutVariables {
  firstName: string;
  lastName: string;
  failedAttempts: number | string;
  reason: string;
  lockedUntil: string;
  ipAddress: string;
  resetLink?: string;
}

export interface PasswordReminderVariables {
  firstName: string;
  lastName: string;
  reminder: string;
  expiresInDays: number | string;
  resetLink?: string;
}

export interface AdministratorDeactivationVariables {
  firstName: string;
  lastName: string;
  deactivatedBy: string;
  reason: string;
  timestamp: string;
  supportLink?: string;
}

export interface LoginAnomalyVariables {
  firstName: string;
  lastName: string;
  anomalyReason: string;
  riskLevel: string;
  riskColor: string;
  browser: string;
  os: string;
  deviceInfo: string;
  location: string;
  previousLocation: string;
  ipAddress: string;
  timestamp: string;
  secureAccountLink?: string;
}

export interface MetricsAlertVariables {
  alertTitle: string;
  alertRuleName: string;
  metricName: string;
  currentValue: string | number;
  threshold: string | number;
  unit: string;
  severity: string;
  severityColor: string;
  statusLabel: string;
  service: string;
  environment: string;
  description: string;
  startsAt: string;
  dashboardLink?: string;
  alertLink?: string;
}

export interface LogsAlertVariables {
  alertTitle: string;
  alertRuleName: string;
  logQuery: string;
  matchCount: string | number;
  threshold: string | number;
  severity: string;
  severityColor: string;
  statusLabel: string;
  service: string;
  environment: string;
  sampleMessage: string;
  startsAt: string;
  logsLink?: string;
  alertLink?: string;
}

export interface TracesAlertVariables {
  alertTitle: string;
  alertRuleName: string;
  operation: string;
  service: string;
  p95Latency: string;
  errorRate: string;
  threshold: string | number;
  severity: string;
  severityColor: string;
  statusLabel: string;
  environment: string;
  startsAt: string;
  traceLink?: string;
  alertLink?: string;
}

export interface UserInvitationVariables {
  inviterName: string;
  organizationName: string;
  roleName: string;
  inviteeEmail: string;
  invitationLink: string;
  expiresInDays: number | string;
}

export interface ApiKeyExpiringVariables {
  firstName: string;
  lastName: string;
  keyName: string;
  keyPrefix: string;
  expiresAt: string;
  daysRemaining: number | string;
  rotateLink?: string;
}

export interface PaymentReceiptVariables {
  firstName: string;
  lastName: string;
  planName: string;
  invoiceNumber: string;
  amount: string;
  paymentMethod: string;
  billingPeriod: string;
  paidAt: string;
  nextBillingDate: string;
  invoiceLink?: string;
}

export interface PaymentFailedVariables {
  firstName: string;
  lastName: string;
  planName: string;
  amount: string;
  paymentMethod: string;
  failureReason: string;
  retryDate: string;
  updatePaymentLink?: string;
}

export interface TrialEndingVariables {
  firstName: string;
  lastName: string;
  planName: string;
  trialEndsAt: string;
  daysRemaining: number | string;
  featuresAtRisk: string;
  upgradeLink?: string;
}

export interface EmailOTPVariables {
  firstName: string;
  lastName: string;
  otpCode: string;
  expirationMinutes: number;
}

export interface UptimeDownVariables {
  monitorName: string;
  monitorUrl: string;
  statusCode: string;
  responseTime: string;
  region: string;
  downSince: string;
  errorMessage?: string;
  monitorLink: string;
}

export interface UptimeUpVariables {
  monitorName: string;
  monitorUrl: string;
  statusCode: string;
  responseTime: string;
  region: string;
  recoveredAt: string;
  downtimeDuration: string;
  monitorLink: string;
}

export interface ReportSummaryVariables {
  reportTitle: string;
  firstName: string;
  lastName: string;
  periodLabel: string;
  periodRange: string;
  uptimePercentage: string;
  incidentCount: string;
  avgResponseTime: string;
  alertCount: string;
  logsIngested: string;
  activeMonitors: string;
  hasIncidents: boolean;
  incidentSummary?: string;
  incidents?: Array<{ title: string; date: string; duration: string }>;
  reportLink: string;
}

export interface SubscriptionActivatedVariables {
  firstName: string;
  lastName: string;
  planName: string;
  billingPeriod: string;
  amount: string;
  nextBillingDate: string;
  featuresIncluded: string;
  dashboardLink: string;
}

export interface SubscriptionExpiringVariables {
  firstName: string;
  lastName: string;
  planName: string;
  expirationDate: string;
  daysRemaining: string;
  renewLink: string;
}

export interface SubscriptionExpiredVariables {
  firstName: string;
  lastName: string;
  planName: string;
  expiredDate: string;
  reactivateLink: string;
}

export interface AlertNotificationVariables {
  alertTitle: string;
  alertRuleName: string;
  description: string;
  severity: string;
  severityColor: string;
  severityClass: string;
  severityBgLight: string;
  statusLabel: string;
  isResolved: boolean;
  currentValue: string;
  threshold: string;
  startsAt: string;
  endsAt?: string;
  fingerprint: string;
  hasLabels: boolean;
  labelsFormatted?: string;
  alertLink: string;
  appName: string;
  logoUrl: string;
}

export interface PostmortemTimelineVariable {
  ts: string;
  event: string;
}

export interface PostmortemDraftVariables {
  postmortemTitle: string;
  incidentTitle: string;
  severity: string;
  severityColor: string;
  severityClass: string;
  statusLabel: string;
  summary?: string;
  detection?: string;
  response?: string;
  firedAt?: string;
  hasTimeline: boolean;
  timeline: PostmortemTimelineVariable[];
  reviewLink: string;
  appName: string;
  logoUrl: string;
}

export interface RcaCompletedVariables {
  incidentTitle: string;
  severity: string;
  severityColor: string;
  severityClass: string;
  statusLabel: string;
  analysisType: string;
  model: string;
  excerpt: string;
  firedAt?: string;
  hasEvidence: boolean;
  evidence: { label: string; value: string }[];
  reviewLink: string;
  appName: string;
  logoUrl: string;
  year?: number;
}

// --- Report Daily ---
export interface DailyMetricItem {
  label: string;
  value: string;
  changePercent: string;
  changeDirection: "up" | "down" | "flat";
}

export interface ResponseTimeDistribution {
  label: string;
  count: string;
  percentage: number;
  color: string;
}

export interface TopAlertItem {
  ruleName: string;
  severity: string;
  severityColor: string;
  count: string;
  lastFired: string;
}

export interface ReportDailyVariables {
  reportTitle: string;
  firstName: string;
  lastName: string;
  periodRange: string;
  generatedAt: string;
  uptimePercentage: number;
  uptimePercentageDisplay: string;
  uptimeStrokeColor: string;
  monitorsUp: string;
  monitorsDown: string;
  monitorsDegraded: string;
  monitorsTotal: string;
  metrics: DailyMetricItem[];
  responseTimeDistribution: ResponseTimeDistribution[];
  hasAlerts: boolean;
  topAlerts: TopAlertItem[];
  reportLink: string;
}

// --- Report Weekly ---
export interface WeeklyDayBar {
  dayLabel: string;
  date: string;
  uptimePercent: number;
  barHeightPx: number;
  barColor: string;
  incidentCount: string;
}

export interface WeeklyComparisonMetric {
  label: string;
  thisWeek: string;
  lastWeek: string;
  changePercent: string;
  changeDirection: "up" | "down" | "flat";
  isPositiveChange: boolean;
}

export interface WeeklyIncidentDay {
  dayLabel: string;
  count: number;
  barWidthPercent: number;
}

export interface ServicePerformanceRow {
  serviceName: string;
  uptime: string;
  uptimePercent: number;
  uptimeBarWidth: number;
  avgResponseTime: string;
  avgResponseTimeMs: number;
  responseTimeBarWidth: number;
  responseTimeColor: string;
}

export interface ReportWeeklyVariables {
  reportTitle: string;
  firstName: string;
  lastName: string;
  periodRange: string;
  generatedAt: string;
  weeklyBars: WeeklyDayBar[];
  comparisonMetrics: WeeklyComparisonMetric[];
  hasIncidents: boolean;
  incidentTimeline: WeeklyIncidentDay[];
  performanceSummary: ServicePerformanceRow[];
  reportLink: string;
}

// --- Report Monthly ---
export interface MonthlyWeekBar {
  weekLabel: string;
  dateRange: string;
  uptimePercent: number;
  barWidthPercent: number;
  barColor: string;
}

export interface MonthlyComparisonRow {
  metric: string;
  currentMonth: string;
  previousMonth: string;
  changePercent: string;
  changeDirection: "up" | "down" | "flat";
  changeColor: string;
}

export interface TopIncidentItem {
  rank: string;
  title: string;
  severity: string;
  severityColor: string;
  duration: string;
  affectedServices: string;
  date: string;
}

export interface ReportMonthlyVariables {
  reportTitle: string;
  firstName: string;
  lastName: string;
  periodRange: string;
  generatedAt: string;
  uptimePercentage: number;
  uptimePercentageDisplay: string;
  uptimeStrokeColor: string;
  slaTarget: string;
  slaActual: string;
  slaCompliant: boolean;
  slaBarWidthPercent: number;
  slaBarColor: string;
  weeklyTrend: MonthlyWeekBar[];
  monthlyComparison: MonthlyComparisonRow[];
  hasIncidents: boolean;
  topIncidents: TopIncidentItem[];
  reportLink: string;
}

// --- Uptime Report ---
export interface EndpointStatusRow {
  name: string;
  url: string;
  status: "UP" | "DOWN" | "DEGRADED" | "PAUSED";
  statusColor: string;
  statusBgColor: string;
  uptimePercent: string;
  uptimeBarWidth: number;
  uptimeBarColor: string;
  responseTime: string;
  region: string;
  hasSSLWarning: boolean;
  sslDaysRemaining?: string;
}

export interface RegionSummary {
  region: string;
  monitorsCount: string;
  avgUptime: string;
  avgResponseTime: string;
}

export interface SSLWarningItem {
  monitorName: string;
  url: string;
  daysUntilExpiry: string;
  expiryDate: string;
  urgencyColor: string;
}

export interface NeedsAttentionItem {
  name: string;
  url: string;
  status: string;
  statusColor: string;
  uptimePercent: string;
  consecutiveDownCount: string;
  lastCheckAt: string;
}

export interface UptimeReportVariables {
  reportTitle: string;
  firstName: string;
  lastName: string;
  organizationName: string;
  periodRange: string;
  generatedAt: string;
  overallUptime: number;
  overallUptimeDisplay: string;
  overallUptimeColor: string;
  totalEndpoints: string;
  endpointsUp: string;
  endpointsDown: string;
  endpointsDegraded: string;
  endpoints: EndpointStatusRow[];
  hasMultipleRegions: boolean;
  regions: RegionSummary[];
  hasSSLWarnings: boolean;
  sslWarnings: SSLWarningItem[];
  hasNeedsAttention: boolean;
  needsAttention: NeedsAttentionItem[];
  reportLink: string;
}

export type TemplateVariables =
  | RegistrationVerificationVariables
  | WelcomeVariables
  | PasswordResetVariables
  | PasswordChangedVariables
  | NewLoginLocationVariables
  | SecurityAlertVariables
  | EmailOTPVariables
  | AlertNotificationVariables
  | UptimeDownVariables
  | UptimeUpVariables
  | ReportSummaryVariables
  | SubscriptionActivatedVariables
  | SubscriptionExpiringVariables
  | SubscriptionExpiredVariables
  | ReportDailyVariables
  | ReportWeeklyVariables
  | ReportMonthlyVariables
  | UptimeReportVariables
  | PostmortemDraftVariables
  | RcaCompletedVariables
  | LoginNotificationVariables
  | MfaConfirmationVariables
  | AccountLockoutVariables
  | PasswordReminderVariables
  | AdministratorDeactivationVariables
  | LoginAnomalyVariables
  | MetricsAlertVariables
  | LogsAlertVariables
  | TracesAlertVariables
  | UserInvitationVariables
  | ApiKeyExpiringVariables
  | PaymentReceiptVariables
  | PaymentFailedVariables
  | TrialEndingVariables;
