import { Injectable } from "@nestjs/common";
import { EmailRendererService } from "./email/EmailRendererService";
import { AuthEmailService } from "./email/AuthEmailService";
import { SecurityEmailService } from "./email/SecurityEmailService";
import { AlertEmailService } from "./email/AlertEmailService";
import { UptimeEmailService } from "./email/UptimeEmailService";
import { ReportEmailService } from "./email/ReportEmailService";
import { BillingEmailService } from "./email/BillingEmailService";

// Re-export every template type so existing imports from this path keep working:
//   import { EmailTemplateType, WelcomeVariables, ... } from ".../EmailService"
export * from "./email/email-template.types";

/**
 * Email Service (facade)
 *
 * Public API preserved exactly. The implementation is split by feature-module
 * category: a shared {@link EmailRendererService} core + per-category services
 * (auth, security, alert, uptime, report, billing). Every method below delegates
 * to the owning service; signatures are forwarded verbatim via `Parameters<…>`
 * so external callers are unaffected.
 */
@Injectable()
export class EmailService {
  constructor(
    private readonly core: EmailRendererService,
    private readonly authEmails: AuthEmailService,
    private readonly securityEmails: SecurityEmailService,
    private readonly alertEmails: AlertEmailService,
    private readonly uptimeEmails: UptimeEmailService,
    private readonly reportEmails: ReportEmailService,
    private readonly billingEmails: BillingEmailService,
  ) {}

  // ── Core rendering + low-level send (used by external callers directly) ──────
  sendRawHtmlEmail(...args: Parameters<EmailRendererService["sendRawHtmlEmail"]>) {
    return this.core.sendRawHtmlEmail(...args);
  }
  sendTemplateEmail(...args: Parameters<EmailRendererService["sendTemplateEmail"]>) {
    return this.core.sendTemplateEmail(...args);
  }
  renderAlertNotificationHtml(
    ...args: Parameters<EmailRendererService["renderAlertNotificationHtml"]>
  ) {
    return this.core.renderAlertNotificationHtml(...args);
  }
  renderPostmortemDraftHtml(
    ...args: Parameters<EmailRendererService["renderPostmortemDraftHtml"]>
  ) {
    return this.core.renderPostmortemDraftHtml(...args);
  }
  renderRcaCompletedHtml(
    ...args: Parameters<EmailRendererService["renderRcaCompletedHtml"]>
  ) {
    return this.core.renderRcaCompletedHtml(...args);
  }
  verifyConnection() {
    return this.core.verifyConnection();
  }

  // ── Auth ─────────────────────────────────────────────────────────────────────
  sendVerificationEmail(...args: Parameters<AuthEmailService["sendVerificationEmail"]>) {
    return this.authEmails.sendVerificationEmail(...args);
  }
  sendWelcomeEmail(...args: Parameters<AuthEmailService["sendWelcomeEmail"]>) {
    return this.authEmails.sendWelcomeEmail(...args);
  }
  sendPasswordResetEmail(...args: Parameters<AuthEmailService["sendPasswordResetEmail"]>) {
    return this.authEmails.sendPasswordResetEmail(...args);
  }
  sendPasswordChangedEmail(...args: Parameters<AuthEmailService["sendPasswordChangedEmail"]>) {
    return this.authEmails.sendPasswordChangedEmail(...args);
  }
  sendEmailOTP(...args: Parameters<AuthEmailService["sendEmailOTP"]>) {
    return this.authEmails.sendEmailOTP(...args);
  }

  // ── Security ───────────────────────────────────────────────────────────────
  sendNewLoginLocationEmail(
    ...args: Parameters<SecurityEmailService["sendNewLoginLocationEmail"]>
  ) {
    return this.securityEmails.sendNewLoginLocationEmail(...args);
  }
  sendSecurityAlertEmail(...args: Parameters<SecurityEmailService["sendSecurityAlertEmail"]>) {
    return this.securityEmails.sendSecurityAlertEmail(...args);
  }

  // ── Alert ────────────────────────────────────────────────────────────────────
  sendAlertNotificationEmail(
    ...args: Parameters<AlertEmailService["sendAlertNotificationEmail"]>
  ) {
    return this.alertEmails.sendAlertNotificationEmail(...args);
  }

  // ── Uptime ───────────────────────────────────────────────────────────────────
  sendUptimeDownEmail(...args: Parameters<UptimeEmailService["sendUptimeDownEmail"]>) {
    return this.uptimeEmails.sendUptimeDownEmail(...args);
  }
  sendUptimeUpEmail(...args: Parameters<UptimeEmailService["sendUptimeUpEmail"]>) {
    return this.uptimeEmails.sendUptimeUpEmail(...args);
  }
  sendUptimeReportEmail(...args: Parameters<UptimeEmailService["sendUptimeReportEmail"]>) {
    return this.uptimeEmails.sendUptimeReportEmail(...args);
  }

  // ── Report ───────────────────────────────────────────────────────────────────
  sendReportSummaryEmail(...args: Parameters<ReportEmailService["sendReportSummaryEmail"]>) {
    return this.reportEmails.sendReportSummaryEmail(...args);
  }
  sendDailyReportEmail(...args: Parameters<ReportEmailService["sendDailyReportEmail"]>) {
    return this.reportEmails.sendDailyReportEmail(...args);
  }
  sendWeeklyReportEmail(...args: Parameters<ReportEmailService["sendWeeklyReportEmail"]>) {
    return this.reportEmails.sendWeeklyReportEmail(...args);
  }
  sendMonthlyReportEmail(...args: Parameters<ReportEmailService["sendMonthlyReportEmail"]>) {
    return this.reportEmails.sendMonthlyReportEmail(...args);
  }

  // ── Billing / Subscription ───────────────────────────────────────────────────
  sendSubscriptionActivatedEmail(
    ...args: Parameters<BillingEmailService["sendSubscriptionActivatedEmail"]>
  ) {
    return this.billingEmails.sendSubscriptionActivatedEmail(...args);
  }
  sendSubscriptionExpiringEmail(
    ...args: Parameters<BillingEmailService["sendSubscriptionExpiringEmail"]>
  ) {
    return this.billingEmails.sendSubscriptionExpiringEmail(...args);
  }
  sendSubscriptionExpiredEmail(
    ...args: Parameters<BillingEmailService["sendSubscriptionExpiredEmail"]>
  ) {
    return this.billingEmails.sendSubscriptionExpiredEmail(...args);
  }
}
