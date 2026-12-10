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
  UPTIME_REPORT = "uptime-report",
  LOGIN_NOTIFICATION = "login-notification",
  MFA_CONFIRMATION = "mfa-confirmation",
  ACCOUNT_LOCKOUT = "account-lockout",
  PASSWORD_REMINDER = "password-reminder",
  ADMINISTRATOR_DEACTIVATION = "administrator-deactivation",
  LOGIN_ANOMALY = "login-anomaly",
  USER_INVITATION = "user-invitation",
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




export interface UserInvitationVariables {
  inviterName: string;
  organizationName: string;
  roleName: string;
  inviteeEmail: string;
  invitationLink: string;
  expiresInDays: number | string;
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
  | UptimeReportVariables
  | LoginNotificationVariables
  | MfaConfirmationVariables
  | AccountLockoutVariables
  | PasswordReminderVariables
  | AdministratorDeactivationVariables
  | LoginAnomalyVariables
  | UserInvitationVariables;
