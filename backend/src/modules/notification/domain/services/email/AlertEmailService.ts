import { Injectable } from "@nestjs/common";
import { EmailResult } from "../../../infrastructure/providers/IEmailProvider";
import {
  AlertNotificationVariables, EmailTemplateType,
} from "./email-template.types";
import { EmailRendererService } from "./EmailRendererService";

/**
 * Alert feature-module transactional emails.
 * Delegates rendering + delivery to {@link EmailRendererService}.
 */
@Injectable()
export class AlertEmailService {
  constructor(private readonly core: EmailRendererService) {}

  /**
   * Send alert notification email
   */
  async sendAlertNotificationEmail(
    to: string | string[],
    notification: {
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
    },
  ): Promise<EmailResult> {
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
      alertLink: `${this.core.appUrl}/alerts/${notification.alertInstanceId}`,
      appName: this.core.appName,
      logoUrl: `${this.core.appUrl}/tfo-logo.png`,
    };

    const subject = isResolved
      ? `[${this.core.appName}] Resolved: ${notification.alertRuleName}`
      : `[${this.core.appName}] ${notification.severity.toUpperCase()}: ${notification.alertRuleName}`;

    const recipients = Array.isArray(to) ? to : [to];
    let lastResult: EmailResult = { success: false, error: "No recipients" };

    for (const recipient of recipients) {
      try {
        const html = this.core.renderTemplate(
          EmailTemplateType.ALERT_NOTIFICATION,
          variables,
        );
        lastResult = await this.core.emailProvider.send({
          to: recipient,
          subject,
          html,
        });
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        this.core.logger.error(
          `Failed to send alert email to ${recipient}: ${errorMessage}`,
        );
        lastResult = { success: false, error: errorMessage };
      }
    }

    return lastResult;
  }
}
