import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EmailService } from "@/modules/notification/domain/services/EmailService";
import { NotificationChannelService } from "@/modules/alerting/application/services/NotificationChannel.service";
import type { AlertNotification } from "@/modules/alerting/infrastructure/services/INotificationSender";
import type { AlertInstance } from "@/modules/alerting/domain/aggregates/AlertInstance";
import { Postmortem } from "../../domain/aggregates/Postmortem";

/**
 * Delivers a "postmortem draft created" notification through the SAME channel
 * infrastructure that alerts use, so the incident lifecycle notifies on-call
 * with full data parity:
 *
 *  - Email channels get a bespoke branded `postmortem-draft.hbs` template with a
 *    "Review Postmortem" deep link (rendered via EmailService).
 *  - Every other channel type (webhook / slack / discord / msteams / pagerduty /
 *    opsgenie / servicenow / jira / …) reuses the hardened alerting delivery
 *    (NotificationChannelService.sendAlertNotification → NotificationSender),
 *    which keeps the existing SSRF guard, retries, HMAC signing and per-channel
 *    formatting with zero new plumbing.
 *
 * Fire-and-forget: every failure is logged only and never propagates, so a
 * notification problem can never break incident resolution or draft creation.
 */
@Injectable()
export class PostmortemNotificationService {
  private readonly logger = new Logger(PostmortemNotificationService.name);
  private readonly appUrl: string;

  constructor(
    private readonly emailService: EmailService,
    private readonly notificationChannelService: NotificationChannelService,
    config: ConfigService,
  ) {
    this.appUrl =
      config.get<string>("APP_URL") || "http://localhost:5173";
  }

  async notifyDraftCreated(
    postmortem: Postmortem,
    instance: AlertInstance,
  ): Promise<void> {
    try {
      const organizationId = postmortem.getOrganizationId();
      const defaults =
        await this.notificationChannelService.getDefaults(organizationId);
      if (!defaults || defaults.length === 0) {
        this.logger.debug(
          `No default notification channels for org ${organizationId} — skipping postmortem-draft notification`,
        );
        return;
      }

      const incidentTitle = instance.getTitle();
      const severity = String(instance.getSeverity());
      const reviewLink = `${this.appUrl}/postmortems/${postmortem.getId()}`;

      // 1. Email channels → bespoke postmortem template.
      const emailChannels = defaults.filter((c) => c.type === "email");
      if (emailChannels.length > 0) {
        const { html, subject } = this.emailService.renderPostmortemDraftHtml({
          postmortemId: postmortem.getId(),
          postmortemTitle: postmortem.getTitle(),
          incidentTitle,
          severity,
          summary: postmortem.getSummary(),
          detection: postmortem.getDetection(),
          response: postmortem.getResponse(),
          firedAt: instance.getStartsAt(),
          timeline: postmortem.getTimeline().map((t) => ({
            ts: t.ts,
            event: t.event,
          })),
        });

        for (const ch of emailChannels) {
          const recipients = this.extractRecipients(ch.config);
          for (const to of recipients) {
            try {
              await this.emailService.sendRawHtmlEmail(to, subject, html);
            } catch (err) {
              this.logger.warn(
                `Postmortem-draft email to ${to} failed: ${
                  err instanceof Error ? err.message : "unknown"
                }`,
              );
            }
          }
        }
      }

      // 2. Non-email channels → reuse hardened alert delivery.
      const nonEmailIds = defaults
        .filter((c) => c.type !== "email")
        .map((c) => c.id);
      if (nonEmailIds.length > 0) {
        const payload: AlertNotification = {
          alertInstanceId: postmortem.getIncidentId(),
          alertRuleId: instance.getAlertRuleId(),
          alertRuleName: incidentTitle,
          severity,
          status: "resolved",
          title: `Postmortem draft ready — ${incidentTitle}`,
          description:
            `A draft postmortem was auto-generated for the resolved incident ` +
            `"${incidentTitle}". Review it: ${reviewLink}`,
          currentValue: instance.getCurrentValue(),
          threshold: instance.getThreshold(),
          labels: instance.getLabels(),
          annotations: {
            postmortemUrl: reviewLink,
            postmortemStatus: String(postmortem.getStatus()),
          },
          startsAt: instance.getStartsAt(),
          organizationId,
          fingerprint: instance.getFingerprint(),
        };
        await this.notificationChannelService.sendAlertNotification(
          payload,
          nonEmailIds,
        );
      }

      this.logger.log(
        `Postmortem-draft notification dispatched for incident ${postmortem.getIncidentId()} ` +
          `(${emailChannels.length} email, ${nonEmailIds.length} other channel(s))`,
      );
    } catch (error) {
      // Fire-and-forget: never break the resolve / draft flow.
      this.logger.warn(
        `Postmortem-draft notification failed for incident ${postmortem.getIncidentId()}: ${
          error instanceof Error ? error.message : "unknown"
        }`,
      );
    }
  }

  /** Pull email recipients from a channel's (unmasked-for-recipients) config. */
  private extractRecipients(config: unknown): string[] {
    if (!config || typeof config !== "object") return [];
    const rec = (config as { recipients?: unknown }).recipients;
    if (Array.isArray(rec)) {
      return rec.filter((r): r is string => typeof r === "string" && r.length > 0);
    }
    return [];
  }
}
