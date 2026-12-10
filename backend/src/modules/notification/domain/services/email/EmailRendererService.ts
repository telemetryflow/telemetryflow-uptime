import { Injectable, Inject, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as fs from "fs";
import * as path from "path";
import * as Handlebars from "handlebars";
import {
  IEmailProvider, EMAIL_PROVIDER, EmailResult, EmailAttachment,
} from "../../../infrastructure/providers/IEmailProvider";
import { DomainError } from "@/shared/errors";
import {
  AlertNotificationVariables, EmailTemplateType, PostmortemDraftVariables, RcaCompletedVariables, TemplateVariables,
} from "./email-template.types";

/**
 * Email rendering + delivery CORE. Owns the Handlebars template map, helpers,
 * rendering primitives, subject map and the low-level send helpers. The
 * per-feature-module category services and the EmailService facade delegate to
 * this. Behaviour is identical to the pre-split EmailService.
 */
@Injectable()
export class EmailRendererService implements OnModuleInit {
  readonly logger = new Logger(EmailRendererService.name);
  private templates: Map<string, Handlebars.TemplateDelegate> = new Map();
  private readonly templateDir: string;
  readonly appName: string;
  readonly appUrl: string;

  constructor(
    @Inject(EMAIL_PROVIDER)
    public readonly emailProvider: IEmailProvider,
    private readonly configService: ConfigService,
  ) {
    this.templateDir = path.join(__dirname, "../../../infrastructure/templates");
    this.appName =
      this.configService.get<string>("APP_NAME") || "TelemetryFlow";
    this.appUrl =
      this.configService.get<string>("APP_URL") || "http://localhost:5173";
  }

  async onModuleInit() {
    await this.loadTemplates();
    this.registerHelpers();
  }

  private async loadTemplates(): Promise<void> {
    const templateFiles = [
      "registration-verification",
      "welcome",
      "password-reset",
      "password-changed",
      "new-login-location",
      "security-alert",
      "email-otp",
      "alert-notification",
      "uptime-down",
      "uptime-up",
      "report-summary",
      "subscription-activated",
      "subscription-expiring",
      "subscription-expired",
      "report-daily",
      "report-weekly",
      "report-monthly",
      "uptime-report",
      "postmortem-draft",
      "rca-completed",
      "login-notification",
      "mfa-confirmation",
      "account-lockout",
      "password-reminder",
      "administrator-deactivation",
      "login-anomaly",
      "metrics-alert",
      "logs-alert",
      "traces-alert",
      "user-invitation",
      "api-key-expiring",
      "payment-receipt",
      "payment-failed",
      "trial-ending",
    ];

    for (const templateName of templateFiles) {
      const templatePath = path.join(this.templateDir, `${templateName}.hbs`);
      try {
        if (fs.existsSync(templatePath)) {
          const templateContent = fs.readFileSync(templatePath, "utf-8");
          this.templates.set(templateName, Handlebars.compile(templateContent));
          this.logger.log(`Loaded email template: ${templateName}`);
        } else {
          this.logger.warn(`Email template not found: ${templatePath}`);
        }
      } catch (error) {
        this.logger.error(`Failed to load template ${templateName}: ${error}`);
      }
    }
  }

  private registerHelpers(): void {
    // Register common Handlebars helpers
    Handlebars.registerHelper("currentYear", () => new Date().getFullYear());
    Handlebars.registerHelper("appName", () => this.appName);
    Handlebars.registerHelper("appUrl", () => this.appUrl);
    Handlebars.registerHelper("formatDate", (date: Date | string) =>
      new Date(date).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    );

    // Report & uptime template helpers
    Handlebars.registerHelper("subtract", (a: number, b: number) => a - b);

    Handlebars.registerHelper("trendArrow", (direction: string) => {
      switch (direction) {
        case "up":
          return "\u2191";
        case "down":
          return "\u2193";
        default:
          return "\u2192";
      }
    });

    Handlebars.registerHelper("eq", (a: unknown, b: unknown) => a === b);
    Handlebars.registerHelper("gt", (a: number, b: number) => a > b);
    Handlebars.registerHelper("inc", (value: number) => value + 1);
    Handlebars.registerHelper("clampWidth", (value: number) =>
      Math.min(100, Math.max(0, value)),
    );

    // Uptime mini bars helper — renders check history using UPTIME_COLORS
    // Matches MonitorDetailPanel.vue: display:flex; gap:2px; flex:1; border-radius:2px
    // Compact (default): 20 segments inline  |  Wide: 50 segments width:100%
    // Colors: green=#22c55e  red=#ef4444  gray=#9ca3af  orange=#f59e0b
    // Usage: {{{uptimeMiniBars percentage status=status}}}  — compact
    //        {{{uptimeMiniBars percentage wide=true}}}      — wide
    //        {{{uptimeMiniBars checksArray wide=true}}}     — array of status strings
    Handlebars.registerHelper(
      "uptimeMiniBars",
      function (this: unknown, ...args: unknown[]) {
        const options = args[args.length - 1] as {
          hash?: Record<string, unknown>;
        };
        const hash = options?.hash || {};
        const wide = hash.wide === true || hash.wide === "true";
        const firstArg = args[0];

        // UPTIME_COLORS (same as frontend)
        const GREEN = "#22c55e";
        const RED = "#ef4444";
        const GRAY = "#9ca3af";
        const ORANGE = "#f59e0b";

        const barCount = wide ? 50 : 20;
        let colors: string[];

        if (Array.isArray(firstArg)) {
          // Array mode: each element is a status string
          colors = (firstArg as string[]).map((s) => {
            const st = String(s).toLowerCase();
            if (st === "down" || st === "failure") return RED;
            if (
              st === "degraded" ||
              st === "timeout" ||
              st === "error" ||
              st === "pending"
            )
              return ORANGE;
            if (st === "unknown" || st === "paused" || st === "maintenance")
              return GRAY;
            return GREEN;
          });
          while (colors.length < barCount) colors.push(GRAY);
          if (colors.length > barCount)
            colors = colors.slice(colors.length - barCount);
        } else {
          // Percentage mode: scatter non-green segments evenly across the bar
          const percentage = (firstArg as number) || 0;
          const status = hash.status as string | boolean | undefined;
          const statusStr = String(status || "").toLowerCase();
          const isPaused =
            status === true ||
            statusStr === "true" ||
            statusStr === "paused" ||
            statusStr === "unknown";
          const isDegraded =
            statusStr === "degraded" ||
            statusStr === "timeout" ||
            statusStr === "error" ||
            statusStr === "pending";

          const pct = Math.max(0, Math.min(100, percentage));
          const greenCount = Math.round((pct / 100) * barCount);
          const failCount = barCount - greenCount;
          const failColor = isPaused ? GRAY : isDegraded ? ORANGE : RED;

          colors = new Array(barCount).fill(GREEN);
          if (failCount > 0 && failCount < barCount) {
            const step = barCount / failCount;
            for (let j = 0; j < failCount; j++) {
              colors[
                Math.min(barCount - 1, Math.floor(step * j + step * 0.6))
              ] = failColor;
            }
          } else if (failCount >= barCount) {
            colors.fill(failColor);
          }
        }

        if (wide) {
          // Wide: flexbox layout — matches MonitorDetailPanel.vue
          // Uses margin instead of gap for Outlook desktop compatibility
          const barHeight = 24;
          let bars = "";
          for (const color of colors) {
            const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : "#94a3b8";
            bars += `<div style="flex:1;min-width:2px;height:${barHeight}px;background:${safeColor};border-radius:2px;margin:0 1px"></div>`;
          }
          return new Handlebars.SafeString(
            `<div style="display:flex;width:100%">${bars}</div>`,
          );
        } else {
          // Compact: inline-table for email compatibility
          let cells = "";
          for (const color of colors) {
            const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : "#94a3b8";
            cells += `<td style="width:4px;height:16px;background:${safeColor};border-radius:1px">&nbsp;</td>`;
          }
          return new Handlebars.SafeString(
            `<table role="presentation" cellpadding="0" cellspacing="1" border="0" style="display:inline-table;vertical-align:middle"><tr>${cells}</tr></table>`,
          );
        }
      },
    );
  }

  /**
   * Render an email template with variables
   */
  renderTemplate(
    templateType: EmailTemplateType,
    variables: TemplateVariables,
  ): string {
    const template = this.templates.get(templateType);
    if (!template) {
      throw new DomainError(`Email template not found: ${templateType}`, "EMAIL_TEMPLATE_NOT_FOUND");
    }

    const year = new Date().getFullYear();
    const vars = variables as unknown as Record<string, unknown>;
    return template({
      ...variables,
      appName: this.appName,
      appUrl: this.appUrl,
      // Light-background logo (dark wordmark) for white headers.
      logoUrl: vars["logoUrl"] ?? `${this.appUrl}/tfo-logo.png`,
      // Dark-background logo (light wordmark) for dark/black headers.
      // Email clients strip inline SVG, so every header uses a PNG <img>; the
      // template picks {{logoUrl}} (light bg) or {{logoUrlDark}} (dark bg).
      logoUrlDark: vars["logoUrlDark"] ?? `${this.appUrl}/tfo-logo-dark.png`,
      year,
      currentYear: year,
    });
  }

  /**
   * Render the alert-notification.hbs template and return { html, subject }.
   * Used by NotificationSender when sending via per-channel custom SMTP.
   */
  renderAlertNotificationHtml(notification: {
    alertInstanceId: string;
    alertRuleId: string;
    alertRuleName: string;
    severity: string;
    status: "firing" | "resolved";
    title: string;
    description: string;
    currentValue: number;
    threshold: number;
    labels: Record<string, string>;
    startsAt: Date;
    endsAt?: Date;
    fingerprint: string;
  }): { html: string; subject: string } {
    const severityMap: Record<
      string,
      { color: string; bgLight: string; cssClass: string }
    > = {
      critical: { color: "#dc2626", bgLight: "#fef2f2", cssClass: "critical" },
      warning: { color: "#d97706", bgLight: "#fffbeb", cssClass: "warning" },
      info: { color: "#0d9488", bgLight: "#f0fdfa", cssClass: "info" },
    };
    const sev =
      severityMap[notification.severity.toLowerCase()] || severityMap.info;
    const isResolved = notification.status === "resolved";
    const labelEntries = Object.entries(notification.labels);

    const variables: AlertNotificationVariables = {
      alertTitle: notification.title,
      alertRuleName: notification.alertRuleName,
      description: notification.description,
      severity: notification.severity.toUpperCase(),
      severityColor: sev.color,
      severityClass: sev.cssClass,
      severityBgLight: sev.bgLight,
      statusLabel: isResolved ? "RESOLVED" : "FIRING",
      isResolved,
      currentValue: notification.currentValue.toString(),
      threshold: notification.threshold.toString(),
      startsAt: notification.startsAt.toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
      endsAt: notification.endsAt
        ? notification.endsAt.toLocaleString("en-US", {
            dateStyle: "medium",
            timeStyle: "short",
          })
        : undefined,
      fingerprint: notification.fingerprint,
      hasLabels: labelEntries.length > 0,
      labelsFormatted: labelEntries.map(([k, v]) => `${k}="${v}"`).join(", "),
      alertLink: `${this.appUrl}/alerts/${notification.alertInstanceId}`,
      appName: this.appName,
      logoUrl: `${this.appUrl}/tfo-logo.png`,
    };

    const subject = isResolved
      ? `[${this.appName}] Resolved: ${notification.alertRuleName}`
      : `[${this.appName}] ${notification.severity.toUpperCase()}: ${notification.alertRuleName}`;

    const html = this.renderTemplate(
      EmailTemplateType.ALERT_NOTIFICATION,
      variables,
    );
    return { html, subject };
  }

  /**
   * Render the postmortem-draft.hbs template and return { html, subject }.
   * Used by the IRM PostmortemNotificationService when an auto-draft is created.
   * The review link is composed from the app URL (config), never user input.
   */
  renderPostmortemDraftHtml(data: {
    postmortemId: string;
    postmortemTitle: string;
    incidentTitle: string;
    severity: string;
    summary?: string;
    detection?: string;
    response?: string;
    firedAt?: Date;
    timeline?: { ts: string; event: string }[];
  }): { html: string; subject: string } {
    const severityMap: Record<string, { color: string; cssClass: string }> = {
      critical: { color: "#dc2626", cssClass: "critical" },
      warning: { color: "#d97706", cssClass: "warning" },
      info: { color: "#0d9488", cssClass: "info" },
    };
    const sev =
      severityMap[data.severity.toLowerCase()] || severityMap.info;
    const timeline = (data.timeline ?? []).map((t) => ({
      ts: t.ts,
      event: t.event,
    }));

    const variables: PostmortemDraftVariables = {
      postmortemTitle: data.postmortemTitle,
      incidentTitle: data.incidentTitle,
      severity: data.severity.toUpperCase(),
      severityColor: sev.color,
      severityClass: sev.cssClass,
      statusLabel: "DRAFT",
      summary: data.summary,
      detection: data.detection,
      response: data.response,
      firedAt: data.firedAt
        ? data.firedAt.toLocaleString("en-US", {
            dateStyle: "medium",
            timeStyle: "short",
          })
        : undefined,
      hasTimeline: timeline.length > 0,
      timeline,
      reviewLink: `${this.appUrl}/postmortems/${data.postmortemId}`,
      appName: this.appName,
      logoUrl: `${this.appUrl}/tfo-logo.png`,
    };

    const subject = `📝 [${this.appName}] Postmortem draft ready — ${data.incidentTitle}`;
    const html = this.renderTemplate(
      EmailTemplateType.POSTMORTEM_DRAFT,
      variables,
    );
    return { html, subject };
  }

  /**
   * Render the RCA-completed email (TFO theme, mirrors postmortem-draft).
   * All timestamps are absolute — no relative "minutes ago" phrasing.
   */
  renderRcaCompletedHtml(data: {
    incidentId: string;
    incidentTitle: string;
    severity: string;
    analysisType: string;
    model: string;
    content: string;
    firedAt?: Date;
    evidence: { label: string; value: string }[];
  }): { html: string; subject: string } {
    const severityMap: Record<string, { color: string; cssClass: string }> = {
      critical: { color: "#dc2626", cssClass: "critical" },
      warning: { color: "#d97706", cssClass: "warning" },
      info: { color: "#0d9488", cssClass: "info" },
    };
    const sev = severityMap[data.severity.toLowerCase()] || severityMap.info;

    // Excerpt: first ~600 chars of the analysis body, cut on a line boundary.
    const body = data.content.replace(/\s+$/, "");
    const cut =
      body.length > 600
        ? body.slice(0, 600).replace(/\n[^\n]*$/, "") + "…"
        : body;

    const variables: RcaCompletedVariables = {
      incidentTitle: data.incidentTitle,
      severity: data.severity.toUpperCase(),
      severityColor: sev.color,
      severityClass: sev.cssClass,
      statusLabel: data.analysisType.toUpperCase(),
      analysisType: data.analysisType,
      model: data.model,
      excerpt: cut,
      firedAt: data.firedAt
        ? data.firedAt.toLocaleString("en-US", {
            dateStyle: "medium",
            timeStyle: "short",
          })
        : undefined,
      hasEvidence: data.evidence.length > 0,
      evidence: data.evidence,
      reviewLink: `${this.appUrl}/incidents/${data.incidentId}`,
      appName: this.appName,
      logoUrl: `${this.appUrl}/tfo-logo.png`,
      year: new Date().getFullYear(),
    };

    const subject = `🔍 [${this.appName}] RCA completed — ${data.incidentTitle}`;
    const html = this.renderTemplate(EmailTemplateType.RCA_COMPLETED, variables);
    return { html, subject };
  }

  /**
   * Get subject line for a template type
   */
  getSubject(
    templateType: EmailTemplateType,
    variables?: TemplateVariables,
  ): string {
    const subjects: Record<EmailTemplateType, string> = {
      [EmailTemplateType.REGISTRATION_VERIFICATION]: `Verify your ${this.appName} account`,
      [EmailTemplateType.WELCOME]: `Welcome to ${this.appName}!`,
      [EmailTemplateType.PASSWORD_RESET]: `Reset your ${this.appName} password`,
      [EmailTemplateType.PASSWORD_CHANGED]: `Your ${this.appName} password has been changed`,
      [EmailTemplateType.NEW_LOGIN_LOCATION]: `New login to your ${this.appName} account`,
      [EmailTemplateType.SECURITY_ALERT]: `Security alert for your ${this.appName} account`,
      [EmailTemplateType.EMAIL_OTP]: `Your ${this.appName} verification code`,
      [EmailTemplateType.ALERT_NOTIFICATION]: `[${this.appName}] Alert Notification`,
      [EmailTemplateType.UPTIME_DOWN]: `[${this.appName}] Monitor DOWN`,
      [EmailTemplateType.UPTIME_UP]: `[${this.appName}] Monitor Recovered`,
      [EmailTemplateType.REPORT_SUMMARY]: `[${this.appName}] Report Summary`,
      [EmailTemplateType.SUBSCRIPTION_ACTIVATED]: `Your ${this.appName} subscription is active`,
      [EmailTemplateType.SUBSCRIPTION_EXPIRING]: `Your ${this.appName} subscription is expiring soon`,
      [EmailTemplateType.SUBSCRIPTION_EXPIRED]: `Your ${this.appName} subscription has expired`,
      [EmailTemplateType.REPORT_DAILY]: `[${this.appName}] Daily Observability Report`,
      [EmailTemplateType.REPORT_WEEKLY]: `[${this.appName}] Weekly Observability Report`,
      [EmailTemplateType.REPORT_MONTHLY]: `[${this.appName}] Monthly Executive Report`,
      [EmailTemplateType.UPTIME_REPORT]: `[${this.appName}] Organization Uptime Report`,
      [EmailTemplateType.POSTMORTEM_DRAFT]: `[${this.appName}] Postmortem draft ready for review`,
      [EmailTemplateType.RCA_COMPLETED]: `[${this.appName}] Root cause analysis completed`,
      [EmailTemplateType.LOGIN_NOTIFICATION]: `New sign-in to your ${this.appName} account`,
      [EmailTemplateType.MFA_CONFIRMATION]: `Two-factor authentication updated — ${this.appName}`,
      [EmailTemplateType.ACCOUNT_LOCKOUT]: `Your ${this.appName} account has been locked`,
      [EmailTemplateType.PASSWORD_REMINDER]: `Password reminder — ${this.appName}`,
      [EmailTemplateType.ADMINISTRATOR_DEACTIVATION]: `Administrator account deactivated — ${this.appName}`,
      [EmailTemplateType.LOGIN_ANOMALY]: `Unusual sign-in detected on your ${this.appName} account`,
      [EmailTemplateType.METRICS_ALERT]: `[${this.appName}] Metric Alert`,
      [EmailTemplateType.LOGS_ALERT]: `[${this.appName}] Log Alert`,
      [EmailTemplateType.TRACES_ALERT]: `[${this.appName}] Trace Alert`,
      [EmailTemplateType.USER_INVITATION]: `You've been invited to ${this.appName}`,
      [EmailTemplateType.API_KEY_EXPIRING]: `[${this.appName}] An API key is expiring soon`,
      [EmailTemplateType.PAYMENT_RECEIPT]: `Your ${this.appName} payment receipt`,
      [EmailTemplateType.PAYMENT_FAILED]: `Payment failed — action required for your ${this.appName} account`,
      [EmailTemplateType.TRIAL_ENDING]: `Your ${this.appName} trial is ending soon`,
    };

    return subjects[templateType] || `${this.appName} Notification`;
  }

  /**
   * Send a pre-rendered HTML email to a single recipient. Used by callers that
   * compose their own HTML (e.g. the alerting module appending comprehensive
   * metadata + snapshot to the rendered alert-notification template).
   */
  async sendRawHtmlEmail(
    to: string,
    subject: string,
    html: string,
    attachments?: EmailAttachment[],
  ): Promise<EmailResult> {
    try {
      return await this.emailProvider.send({ to, subject, html, attachments });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      this.logger.error(`Failed to send raw HTML email to ${to}: ${errorMessage}`);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Send a templated email
   */
  async sendTemplateEmail(
    to: string,
    templateType: EmailTemplateType,
    variables: TemplateVariables,
  ): Promise<EmailResult> {
    try {
      const html = this.renderTemplate(templateType, variables);
      const subject = this.getSubject(templateType, variables);

      return await this.emailProvider.send({
        to,
        subject,
        html,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      this.logger.error(
        `Failed to send ${templateType} email to ${to}: ${errorMessage}`,
      );
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Send a templated email with a custom subject line
   */
  async sendTemplateEmailWithSubject(
    to: string,
    subject: string,
    templateType: EmailTemplateType,
    variables: TemplateVariables,
  ): Promise<EmailResult> {
    try {
      const html = this.renderTemplate(templateType, variables);
      return await this.emailProvider.send({ to, subject, html });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      this.logger.error(
        `Failed to send ${templateType} email to ${to}: ${errorMessage}`,
      );
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Send a templated email to multiple recipients
   */
  async sendToRecipients(
    to: string | string[],
    subject: string,
    templateType: EmailTemplateType,
    variables: TemplateVariables,
  ): Promise<EmailResult> {
    const recipients = Array.isArray(to) ? to : [to];
    let lastResult: EmailResult = { success: false, error: "No recipients" };

    for (const recipient of recipients) {
      lastResult = await this.sendTemplateEmailWithSubject(
        recipient,
        subject,
        templateType,
        variables,
      );
    }

    return lastResult;
  }

  /**
   * Verify email provider connection
   */
  async verifyConnection(): Promise<boolean> {
    return this.emailProvider.verify();
  }
}
