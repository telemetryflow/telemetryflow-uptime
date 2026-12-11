/**
 * Notification email TEMPLATES — the message bodies/subjects TelemetryFlow (TDID)
 * renders when a notification is sent (account/auth, security, alert, and uptime
 * monitor lifecycle emails).
 *
 * Distinct from notification-channels.ts (WHERE a message goes) and the delivery
 * log (WHAT was sent). This is the template catalog (the content + tokens).
 *
 * Brand: TFO = Telemetri Data (TDID) only — mock data is TDID-branded
 * (@telemetryflow.id). Mock is deterministic (no Math.random) for stable snapshots.
 *
 * MOCK FOLLOWS THE SEED: this catalog mirrors the TFO-Uptime backend seed catalog
 * (`backend/.../persistence/seeds/catalog/*`) — scoped to the uptime/status-page
 * product (auth → security → alert → uptime; no report/billing). The preview
 * renders the REAL `.hbs` design — the identical bodies the seed stores and live
 * mode serves — loaded lazily from `notification-template-bodies/`.
 */
import { config } from "@/config";
import { iamClient } from "./iam";

export const NOTIFICATION_TEMPLATE_ENDPOINTS = {
  // LIST/GET are REAL backend routes (perm notifications:read) returning the
  // system template catalog seeded from the EmailService .hbs templates. SEND is
  // the REAL send endpoint (POST { templateName, templateData }, notifications:send).
  // Paths are RELATIVE to the iamClient base (which is already `${iamApiUrl}/api/v2`).
  // Do NOT prefix `/api/v2` here or it doubles → /api/v2/api/v2/... → 404
  // (matches notification-channels.ts, which uses bare "/notification-channels").
  LIST: "/notifications/templates",
  GET: (id: string) => `/notifications/templates/${id}`,
  SEND: "/notifications/send",
} as const;

export type TemplateChannel = "email" | "slack" | "webhook";

// Categories present in the TFO-Uptime catalog (uptime/status-page scope).
export type TemplateCategory = "auth" | "security" | "alert" | "uptime";

export interface NotificationTemplate {
  id: string;
  key: string;
  name: string;
  category: TemplateCategory;
  channel: TemplateChannel;
  subject: string;
  /** Short HTML/markdown body preview with interpolation tokens. */
  bodyPreview: string;
  /** Interpolation tokens the template exposes, e.g. `{{alert.name}}`. */
  tokens: string[];
  enabled: boolean;
  isDefault: boolean;
  locale: string;
  updatedBy: string;
  lastEditedAt: string;
  lastSentAt: string | null;
  timesSent: number;
}

export interface TemplateListResult {
  data: NotificationTemplate[];
  total: number;
}

const iso = (d: string) => new Date(d).toISOString();

// ==================== MOCK (TDID only) ====================

interface Seed {
  key: string;
  name: string;
  category: TemplateCategory;
  channel: TemplateChannel;
  subject: string;
  /** Short gist of the template (mock-only metadata; not shown in the preview). */
  intro: string;
  /** Legacy mock-CTA hints — retained as documentation, no longer rendered. */
  ctaLabel?: string;
  ctaToken?: string;
  accent?: string;
  tokens: string[];
  enabled?: boolean;
  isDefault?: boolean;
  editedDaysAgo: number;
  lastSentHoursAgo: number | null;
  timesSent: number;
}

/**
 * Lazy raw loader for the REAL `.hbs` template bodies — the exact files the
 * backend EmailService renders and the seed stores verbatim, copied under
 * `notification-template-bodies/`. `eager: false` keeps the email HTML out of the
 * main bundle: a body is fetched only when a template preview is opened, so mock
 * mode shows the IDENTICAL design to live mode (mock = seed).
 */
const TEMPLATE_BODY_LOADERS = import.meta.glob(
  "./notification-template-bodies/*.hbs",
  { query: "?raw", import: "default" },
) as Record<string, () => Promise<string>>;

/** Load the real `.hbs` body for a template key, or "" when absent. */
async function loadTemplateBody(key: string): Promise<string> {
  const loader =
    TEMPLATE_BODY_LOADERS[`./notification-template-bodies/${key}.hbs`];
  return loader ? ((await loader()) ?? "") : "";
}

const SEEDS: Seed[] = [
  // ── AUTH ─────────────────────────────────────────────────────────────────────
  { key: "registration-verification", name: "Registration Verification", category: "auth", channel: "email",
    subject: "Verify your {{appName}} account",
    intro: "Confirm your email address to activate your TelemetryFlow account.",
    ctaLabel: "Verify Email", ctaToken: "verificationLink",
    tokens: ["firstName", "lastName", "verificationLink", "expirationHours"],
    isDefault: true, editedDaysAgo: 8, lastSentHoursAgo: 3, timesSent: 1560 },
  { key: "welcome", name: "Welcome", category: "auth", channel: "email",
    subject: "Welcome to {{appName}}!",
    intro: "Your workspace is ready — start shipping observability in minutes.",
    ctaLabel: "Get Started", ctaToken: "loginLink",
    tokens: ["firstName", "lastName", "loginLink"],
    isDefault: true, editedDaysAgo: 4, lastSentHoursAgo: 6, timesSent: 1488 },
  { key: "password-reset", name: "Password Reset", category: "auth", channel: "email",
    subject: "Reset your {{appName}} password",
    intro: "We received a request to reset your password. Set a new one below.",
    ctaLabel: "Reset Password", ctaToken: "resetLink",
    tokens: ["firstName", "lastName", "resetLink", "expirationMinutes"],
    isDefault: true, editedDaysAgo: 9, lastSentHoursAgo: 5, timesSent: 1197 },
  { key: "password-changed", name: "Password Changed", category: "auth", channel: "email",
    subject: "Your {{appName}} password has been changed",
    intro: "Your account password was changed. If this wasn't you, contact support.",
    ctaLabel: "Contact Support", ctaToken: "supportLink",
    tokens: ["firstName", "lastName", "changedAt", "ipAddress", "supportLink"],
    editedDaysAgo: 13, lastSentHoursAgo: 9, timesSent: 701 },
  { key: "email-otp", name: "Email OTP", category: "auth", channel: "email",
    subject: "Your {{appName}} verification code",
    intro: "Use this one-time code to continue. It expires shortly — don't share it.",
    tokens: ["firstName", "lastName", "otpCode", "expirationMinutes", "purpose"],
    editedDaysAgo: 6, lastSentHoursAgo: 1, timesSent: 2890 },
  { key: "mfa-confirmation", name: "MFA Confirmation", category: "auth", channel: "email",
    subject: "Two-factor authentication updated — {{appName}}",
    intro: "Two-factor authentication was updated on your account.",
    ctaLabel: "Review Security Settings", ctaToken: "secureAccountLink",
    tokens: ["firstName", "lastName", "enabledLabel", "methodLabel", "timestamp", "ipAddress", "secureAccountLink"],
    editedDaysAgo: 18, lastSentHoursAgo: 40, timesSent: 174 },
  { key: "password-reminder", name: "Password Reminder", category: "auth", channel: "email",
    subject: "Password reminder — {{appName}}",
    intro: "Your scheduled password reminder — update it to stay secure.",
    ctaLabel: "Update Password", ctaToken: "resetLink",
    tokens: ["firstName", "lastName", "reminder", "expiresInDays", "resetLink"],
    enabled: false, editedDaysAgo: 24, lastSentHoursAgo: null, timesSent: 41 },
  { key: "user-invitation", name: "User Invitation", category: "auth", channel: "email",
    subject: "You've been invited to {{appName}}",
    intro: "You've been invited to join an organization on TelemetryFlow.",
    ctaLabel: "Accept Invitation", ctaToken: "invitationLink",
    tokens: ["inviterName", "organizationName", "roleName", "inviteeEmail", "invitationLink", "expiresInDays"],
    editedDaysAgo: 5, lastSentHoursAgo: 4, timesSent: 489 },

  // ── SECURITY ─────────────────────────────────────────────────────────────────
  { key: "login-notification", name: "Login Notification", category: "security", channel: "email",
    subject: "New sign-in to your {{appName}} account",
    intro: "A new sign-in to your account was detected.",
    ctaLabel: "Secure Your Account", ctaToken: "secureAccountLink", accent: "#f59e0b",
    tokens: ["firstName", "lastName", "browser", "os", "deviceInfo", "location", "ipAddress", "timestamp", "secureAccountLink"],
    editedDaysAgo: 7, lastSentHoursAgo: 1, timesSent: 2043 },
  { key: "login-anomaly", name: "Login Anomaly", category: "security", channel: "email",
    subject: "Unusual sign-in detected on your {{appName}} account",
    intro: "We flagged an anomalous sign-in on your account. Review it now.",
    ctaLabel: "Secure Your Account", ctaToken: "secureAccountLink", accent: "#ef4444",
    tokens: ["firstName", "lastName", "anomalyReason", "riskLevel", "riskColor", "browser", "os", "deviceInfo", "location", "previousLocation", "ipAddress", "timestamp", "secureAccountLink"],
    editedDaysAgo: 3, lastSentHoursAgo: 8, timesSent: 311 },
  { key: "new-login-location", name: "New Login Location", category: "security", channel: "email",
    subject: "New login to your {{appName}} account",
    intro: "A new login from a new device or location occurred.",
    ctaLabel: "Review Sessions", ctaToken: "sessionsLink", accent: "#f59e0b",
    tokens: ["firstName", "lastName", "deviceInfo", "location", "ipAddress", "time", "secureAccountLink", "sessionsLink"],
    editedDaysAgo: 7, lastSentHoursAgo: 2, timesSent: 1322 },
  { key: "security-alert", name: "Security Alert", category: "security", channel: "email",
    subject: "Security alert for your {{appName}} account",
    intro: "We detected a security event on your account.",
    ctaLabel: "Contact Support", ctaToken: "supportLink", accent: "#ef4444",
    tokens: ["firstName", "lastName", "reason", "actionRequired", "secureAccountLink", "supportLink"],
    editedDaysAgo: 5, lastSentHoursAgo: 15, timesSent: 356 },
  { key: "account-lockout", name: "Account Lockout", category: "security", channel: "email",
    subject: "Your {{appName}} account has been locked",
    intro: "Your account was locked after repeated failed sign-in attempts.",
    ctaLabel: "Reset Your Password", ctaToken: "resetLink", accent: "#ef4444",
    tokens: ["firstName", "lastName", "failedAttempts", "reason", "lockedUntil", "ipAddress", "resetLink"],
    editedDaysAgo: 10, lastSentHoursAgo: 65, timesSent: 97 },
  { key: "administrator-deactivation", name: "Administrator Deactivation", category: "security", channel: "email",
    subject: "Administrator account deactivated — {{appName}}",
    intro: "An administrator account was deactivated.",
    ctaLabel: "Contact Support", ctaToken: "supportLink", accent: "#ef4444",
    tokens: ["firstName", "lastName", "deactivatedBy", "reason", "timestamp", "supportLink"],
    editedDaysAgo: 14, lastSentHoursAgo: 120, timesSent: 22 },

  // ── ALERT ──────────────────────────────────────────────────────────────────
  { key: "alert-notification", name: "Alert Notification", category: "alert", channel: "email",
    subject: "[{{appName}}] Alert Notification",
    intro: "An alert has fired in your environment.",
    ctaLabel: "View Alert", ctaToken: "alertLink", accent: "#f97316",
    tokens: ["alertTitle", "alertRuleName", "description", "severity", "severityColor", "severityClass", "statusLabel", "currentValue", "threshold", "startsAt", "endsAt", "labelsFormatted", "fingerprint", "alertLink"],
    isDefault: true, editedDaysAgo: 3, lastSentHoursAgo: 1, timesSent: 3771 },

  // ── UPTIME ───────────────────────────────────────────────────────────────────
  { key: "uptime-down", name: "Uptime Down", category: "uptime", channel: "email",
    subject: "[{{appName}}] Monitor DOWN",
    intro: "A monitor is not responding.",
    ctaLabel: "View Monitor", ctaToken: "monitorLink", accent: "#ef4444",
    tokens: ["monitorName", "monitorUrl", "statusCode", "responseTime", "region", "downSince", "errorMessage", "monitorLink"],
    isDefault: true, editedDaysAgo: 4, lastSentHoursAgo: 3, timesSent: 918 },
  { key: "uptime-up", name: "Uptime Up", category: "uptime", channel: "email",
    subject: "[{{appName}}] Monitor Recovered",
    intro: "A previously-down monitor is back online.",
    ctaLabel: "View Monitor", ctaToken: "monitorLink", accent: "#16a34a",
    tokens: ["monitorName", "monitorUrl", "statusCode", "responseTime", "region", "recoveredAt", "downtimeDuration", "monitorLink"],
    editedDaysAgo: 4, lastSentHoursAgo: 6, timesSent: 904 },
  { key: "uptime-report", name: "Uptime Report", category: "uptime", channel: "email",
    subject: "[{{appName}}] Organization Uptime Report",
    intro: "Your organization uptime status report is ready.",
    ctaLabel: "Open Report", ctaToken: "reportLink",
    tokens: ["organizationName", "periodRange", "overallUptimeDisplay", "monitorCount", "upCount", "degradedCount", "downCount", "avgResponseTime", "reportLink"],
    editedDaysAgo: 6, lastSentHoursAgo: 120, timesSent: 61 },
];

const EDITORS = [
  "administrator.telemetryflow@telemetryflow.id",
  "developer.telemetryflow@telemetryflow.id",
  "superadmin.telemetryflow@telemetryflow.id",
];
const BASE_MS = new Date("2026-11-26T11:00:00Z").getTime();
const HOUR = 3_600_000;
const DAY = 86_400_000;

const MOCK_TEMPLATES: NotificationTemplate[] = SEEDS.map((s, i) => ({
  id: `tmpl-${String(i + 1).padStart(3, "0")}`,
  key: s.key,
  name: s.name,
  category: s.category,
  channel: s.channel,
  subject: s.subject,
  // Lean list (mirrors the live list endpoint, which omits the body); the real
  // .hbs body is loaded on demand by previewTemplate()/getTemplate().
  bodyPreview: "",
  tokens: s.tokens,
  enabled: s.enabled ?? true,
  isDefault: s.isDefault ?? false,
  locale: "en",
  updatedBy: EDITORS[i % EDITORS.length],
  lastEditedAt: iso(new Date(BASE_MS - s.editedDaysAgo * DAY).toISOString()),
  lastSentAt:
    s.lastSentHoursAgo == null ? null : iso(new Date(BASE_MS - s.lastSentHoursAgo * HOUR).toISOString()),
  timesSent: s.timesSent,
}));


// ==================== RENDER + TEST-SEND (mock email sending) ====================

/** A rendered email ready to display/send — tokens resolved to sample values. */
export interface RenderedTemplate {
  templateId: string;
  channel: TemplateChannel;
  subject: string;
  /** Token-resolved HTML body (first-party mock content; sanitize before v-html). */
  html: string;
  sampleContext: Record<string, string>;
}

/** Result of a mock "Send Test" — mirrors a real SMTP/provider acknowledgement. */
export interface TestSendResult {
  messageId: string;
  templateId: string;
  recipient: string;
  channel: TemplateChannel;
  subject: string;
  status: "delivered" | "queued";
  latencyMs: number;
  providerResponse: string;
  sentAt: string;
}

/** Realistic sample values for the interpolation tokens the templates expose. */
const SAMPLE_CONTEXT: Record<string, string> = {
  "alert.name": "High CPU Utilisation",
  "incident.title": "API Latency Degradation",
  severity: "Critical",
  service: "api-gateway",
  value: "92.4%",
  threshold: "85%",
  startedAt: "2026-11-26 10:42:00",
  resolvedAt: "2026-11-26 11:07:00",
  acknowledgedBy: "on-call@telemetryflow.id",
  runbookUrl: "https://telemetryflow.id/runbooks/high-cpu",
  silenceUrl: "https://telemetryflow.id/alerts/silence/AL-4821",
  dashboardUrl: "https://telemetryflow.id/d/infra-overview",
  statusUrl: "https://status.telemetryflow.id/telemetryflow",
  environment: "production",
  region: "ap-southeast-1",
  org: "Telemetri Data Indonesia",
  user: "Dewi Pratama",
  inviteUrl: "https://telemetryflow.id/invite/accept/9f3a2c",
  resetUrl: "https://telemetryflow.id/account/reset/7b1e9d",
  period: "Last 24 hours",
  openCount: "4",
  resolvedCount: "39",
  window: "Sat 02:00–04:00 WIB",
  // ── v1.1 template tokens (auth / security / uptime / report / billing) ──────
  firstName: "Dewi",
  lastName: "Pratama",
  verificationLink: "https://telemetryflow.id/verify/9f3a2c7b",
  verificationToken: "9F3A2C7B",
  expiryHours: "24",
  expirationHours: "24",
  expirationMinutes: "15",
  resetLink: "https://telemetryflow.id/account/reset/7b1e9d",
  resetToken: "7B1E9D44",
  loginLink: "https://telemetryflow.id/login",
  browser: "Chrome 141",
  browserInfo: "Chrome 141 on macOS",
  os: "macOS 15",
  deviceInfo: "MacBook Pro · Chrome 141",
  location: "Jakarta, Indonesia",
  ipAddress: "103.47.132.88",
  timestamp: "2026-11-26 10:42:00",
  changedAt: "2026-11-26 10:42:00",
  time: "2026-11-26 10:42:00",
  alertType: "Unusual sign-in location",
  details: "Sign-in from a new device in Jakarta, Indonesia.",
  reason: "Multiple failed sign-in attempts detected.",
  actionRequired: "Review recent activity and reset your password.",
  supportLink: "https://telemetryflow.id/support",
  enabledLabel: "enabled",
  failedAttempts: "5",
  lockedUntil: "2026-11-26 11:12:00",
  reminder: "Your password will expire in 7 days — update it to stay secure.",
  otpCode: "483920",
  alertTitle: "High CPU Utilisation",
  alertRuleName: "cpu-utilisation-prod",
  description: "CPU usage exceeded the configured threshold on api-gateway-3.",
  severityColor: "#dc2626",
  statusLabel: "Firing",
  currentValue: "92.4%",
  startsAt: "2026-11-26 10:42:00",
  alertLink: "https://telemetryflow.id/alerts/AL-4821",
  incidentTitle: "API Latency Degradation",
  postmortemLink: "https://telemetryflow.id/incidents/INC-2041/postmortem",
  rootCause: "Connection-pool exhaustion after a deploy regression.",
  rcaLink: "https://telemetryflow.id/incidents/INC-2041/rca",
  monitorName: "api.telemetryflow.id",
  monitorUrl: "https://api.telemetryflow.id/health",
  statusCode: "503",
  responseTime: "2,180 ms",
  downSince: "2026-11-26 10:38:00",
  errorMessage: "Gateway timeout",
  recoveredAt: "2026-11-26 10:51:00",
  downtimeDuration: "13m 22s",
  monitorLink: "https://telemetryflow.id/synthetic/monitors/api-health",
  reportTitle: "Weekly Reliability Report",
  periodLabel: "Weekly",
  periodRange: "Nov 20 – Nov 26, 2026",
  reportDate: "2026-11-26",
  weekRange: "Nov 20 – Nov 26",
  monthYear: "November 2026",
  uptimePercentage: "99.94%",
  overallUptime: "99.94%",
  weekComparison: "+0.03%",
  incidentCount: "2",
  avgResponseTime: "214 ms",
  alertCount: "47",
  logsIngested: "2.8B",
  activeMonitors: "18",
  statusSummary: "17 up · 1 degraded · 0 down",
  slaTarget: "99.9%",
  slaActual: "99.94%",
  slaStatus: "Met",
  totalEndpoints: "18",
  endpointsUp: "17",
  endpointsDown: "0",
  endpointsDegraded: "1",
  reportLink: "https://telemetryflow.id/reports/weekly",
  planName: "Scale",
  billingPeriod: "Annual",
  amount: "$2,400.00",
  nextBillingDate: "2027-11-26",
  featuresIncluded: "Unlimited monitors · 1-year retention · SSO · Priority support",
  dashboardLink: "https://telemetryflow.id/d/overview",
  expirationDate: "2026-12-10",
  expiredDate: "2026-11-24",
  daysRemaining: "14",
  renewLink: "https://telemetryflow.id/billing/renew",
  reactivateLink: "https://telemetryflow.id/billing/reactivate",
  // ── Handlebars globals (resolved by EmailService helpers at send time;
  //    filled here so the real .hbs body renders cleanly in the preview) ──────
  appName: "TelemetryFlow",
  appUrl: "https://telemetryflow.id",
  // Light-background logo (dark wordmark) for white headers.
  logoUrl: "https://telemetryflow.id/tfo-logo.png",
  // Dark-background logo (light wordmark) for dark/black headers.
  logoUrlDark: "https://telemetryflow.id/tfo-logo-dark.png",
  year: String(new Date().getFullYear()),
  // ── Auth / security (new templates) ─────────────────────────────────────────
  methodLabel: "Authenticator app",
  secureAccountLink: "https://telemetryflow.id/account/security",
  sessionsLink: "https://telemetryflow.id/account/sessions",
  deactivatedBy: "superadmin.telemetryflow@telemetryflow.id",
  expiresInDays: "7",
  purpose: "sign in",
  anomalyReason: "Sign-in from an unrecognised device and a new country.",
  riskLevel: "High",
  riskColor: "#dc2626",
  previousLocation: "Jakarta, Indonesia",
  inviterName: "Dewi Pratama",
  organizationName: "Telemetri Data Indonesia",
  roleName: "Developer",
  inviteeEmail: "new.member@telemetryflow.id",
  invitationLink: "https://telemetryflow.id/invite/accept/9f3a2c",
  keyName: "prod-ingest-key",
  keyPrefix: "tfo_live_9f3a…c7b",
  expiresAt: "2026-12-12 00:00:00",
  rotateLink: "https://telemetryflow.id/settings/api-keys",
  // ── Signal alerts (metrics / logs / traces) ─────────────────────────────────
  metricName: "system.cpu.utilization",
  unit: "%",
  severityClass: "critical",
  labelsFormatted: "service=api-gateway, env=production",
  fingerprint: "a1b2c3d4e5f6",
  endsAt: "—",
  logQuery: "level:error AND service:api-gateway",
  matchCount: "128",
  sampleMessage: "ERROR connection pool exhausted (max=50) on api-gateway-3",
  logsLink: "https://telemetryflow.id/telemetry/logs",
  operation: "POST /v2/checkout",
  p95Latency: "1,240 ms",
  errorRate: "4.8%",
  traceLink: "https://telemetryflow.id/telemetry/traces",
  // ── Report extras ───────────────────────────────────────────────────────────
  generatedAt: "2026-11-26 06:00:00",
  uptimePercentageDisplay: "99.94%",
  overallUptimeDisplay: "99.94%",
  monitorsUp: "17",
  monitorsDegraded: "1",
  monitorsDown: "0",
  monitorCount: "18",
  upCount: "17",
  degradedCount: "1",
  downCount: "0",
};

function fillTokens(text: string): string {
  return text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, key) => SAMPLE_CONTEXT[key] ?? m);
}

/**
 * Remove any Handlebars that survived token substitution — block helpers
 * (`{{#if x}}…{{/if}}`, `{{else}}`), helper calls (`{{formatDate x}}`) and
 * unresolved tokens — so a real .hbs body (served by the backend in live mode)
 * renders as clean HTML in the preview. Block tags are dropped but their inner
 * content is kept.
 */
function stripHandlebars(text: string): string {
  return text
    .replace(/\{\{\{[^}]*\}\}\}/g, "") // triple-stache raw output ({{{x}}})
    .replace(/\{\{[^}]*\}\}/g, ""); // tokens, block tags ({{#if}}/{{/if}}/{{#each}}/{{else}}), helpers
}

/** Pure, deterministic render of a template with the sample context. */
export function renderTemplateFrom(tpl: NotificationTemplate): RenderedTemplate {
  const used: Record<string, string> = {};
  for (const tk of tpl.tokens) {
    const key = tk.replace(/[{}]/g, "").trim();
    if (SAMPLE_CONTEXT[key] != null) used[key] = SAMPLE_CONTEXT[key];
  }
  return {
    templateId: tpl.id,
    channel: tpl.channel,
    subject: stripHandlebars(fillTokens(tpl.subject)),
    html: stripHandlebars(fillTokens(tpl.bodyPreview)),
    sampleContext: used,
  };
}

// ==================== API ====================

export const notificationTemplatesApi = {
  async listTemplates(): Promise<NotificationTemplate[]> {
    if (config.useMock) return [...MOCK_TEMPLATES];
    const res: any = await iamClient.get(NOTIFICATION_TEMPLATE_ENDPOINTS.LIST);
    const body = res?.data ?? res;
    return (body?.data ?? body ?? []) as NotificationTemplate[];
  },

  async getTemplate(id: string): Promise<NotificationTemplate | null> {
    if (config.useMock) {
      const tpl = MOCK_TEMPLATES.find((t) => t.id === id) ?? MOCK_TEMPLATES[0] ?? null;
      if (!tpl) return null;
      // Attach the REAL .hbs body (same as the live detail endpoint returns).
      return { ...tpl, bodyPreview: await loadTemplateBody(tpl.key) };
    }
    const res: any = await iamClient.get(NOTIFICATION_TEMPLATE_ENDPOINTS.GET(id));
    const body = res?.data ?? res;
    return (body?.data ?? body ?? null) as NotificationTemplate | null;
  },

  /**
   * Render a template to its final email (tokens resolved) for preview. In mock
   * mode this renders the REAL .hbs design (identical to seed/live); in live mode
   * it fetches the template (whose `bodyPreview` is the REAL .hbs body) and
   * renders it client-side — unresolved Handlebars is stripped so it stays clean.
   */
  async previewTemplate(id: string): Promise<RenderedTemplate | null> {
    if (config.useMock) {
      const tpl = MOCK_TEMPLATES.find((t) => t.id === id);
      if (!tpl) return null;
      // Render the REAL .hbs design (identical to seed/live), not a stub body.
      const body = await loadTemplateBody(tpl.key);
      return renderTemplateFrom({ ...tpl, bodyPreview: body });
    }
    const tpl = await this.getTemplate(id);
    return tpl ? renderTemplateFrom(tpl) : null;
  },

  /** Send a TEST email of this template to a recipient — mock SMTP acknowledgement. */
  async sendTestTemplate(id: string, recipient: string): Promise<TestSendResult> {
    const tpl = MOCK_TEMPLATES.find((t) => t.id === id);
    if (config.useMock) {
      const rendered = tpl ? renderTemplateFrom(tpl) : null;
      // Deterministic latency from the template index so snapshots are stable.
      const idx = MOCK_TEMPLATES.findIndex((t) => t.id === id);
      const latencyMs = 180 + ((idx + 1) * 37) % 420;
      return {
        messageId: `<test-${id}-${BASE_MS}@smtp.telemetryflow.id>`,
        templateId: id,
        recipient,
        channel: tpl?.channel ?? "email",
        subject: rendered?.subject ?? tpl?.subject ?? "",
        status: idx % 4 === 0 ? "queued" : "delivered",
        latencyMs,
        providerResponse: "250 2.0.0 OK — queued as 7F3A2C9D1",
        sentAt: new Date().toISOString(),
      };
    }
    // Real backend: templateName is the template KEY, templateData the context.
    const res: any = await iamClient.post(NOTIFICATION_TEMPLATE_ENDPOINTS.SEND, {
      templateName: tpl?.key ?? id,
      templateData: { to: recipient, ...SAMPLE_CONTEXT },
    });
    const body = res?.data ?? res;
    return {
      messageId: body?.messageId ?? body?.id ?? `<${id}@smtp.telemetryflow.id>`,
      templateId: id,
      recipient,
      channel: tpl?.channel ?? "email",
      subject: body?.subject ?? tpl?.subject ?? "",
      status: body?.status === "queued" ? "queued" : "delivered",
      latencyMs: Number(body?.latencyMs ?? 0),
      providerResponse: body?.providerResponse ?? body?.message ?? "250 2.0.0 OK",
      sentAt: body?.sentAt ?? new Date().toISOString(),
    };
  },
};
