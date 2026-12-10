import { Injectable, Logger, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as crypto from "crypto";
import * as nodemailer from "nodemailer";
import {
  INotificationSender,
  AlertNotification,
  NotificationChannelConfig,
  SendNotificationResult,
} from "./INotificationSender";
import { EmailService } from "../../../notification/domain/services/EmailService";
import type { EmailAttachment } from "../../../notification/infrastructure/providers/IEmailProvider";
import { svgToPngBuffer, svgToPngDataUri } from "./snapshotPng";
import { assertPublicHost, assertPublicUrl } from "@/shared/ssrf-guard";

/** Content-ID used to embed the alert graph PNG inline in emails. */
const SNAPSHOT_CID = "alert-snapshot";

@Injectable()
export class NotificationSender implements INotificationSender {
  private readonly logger = new Logger(NotificationSender.name);
  private readonly appName: string;
  private readonly appUrl: string;

  constructor(
    private readonly configService: ConfigService,
    @Optional() private readonly emailService?: EmailService,
  ) {
    this.appName =
      this.configService.get<string>("APP_NAME") || "TelemetryFlow";
    this.appUrl =
      this.configService.get<string>("APP_URL") || "http://localhost:5173";
  }

  // ===========================================================================
  // SSRF guard — every outbound webhook/HTTP fetch to a user-configured URL is
  // screened first so a notification channel cannot be pointed at internal /
  // loopback / link-local hosts (e.g. cloud metadata at 169.254.169.254).
  // Returns an error message when blocked, or null when the URL is safe.
  // ===========================================================================
  private async guardFetchUrl(
    url: string,
    channelType: string,
  ): Promise<string | null> {
    try {
      await assertPublicUrl(url);
      return null;
    } catch (error) {
      const msg = error instanceof Error ? error.message : "blocked URL";
      this.logger.warn(
        `[${channelType.toUpperCase()}] Blocked outbound fetch to unsafe URL: ${msg}`,
      );
      return `Blocked unsafe webhook URL: ${msg}`;
    }
  }

  // ===========================================================================
  // Comprehensive-metadata helpers — build caption/query/tags/impacted-resources/
  // policy/priority/snapshot sections for each channel's visual format.
  // ===========================================================================

  /**
   * Comma-joined tag chips, e.g. "provider=prometheus, env=production".
   */
  private formatTagsInline(
    tags?: Array<{ key: string; value: string; category?: string }>,
  ): string | null {
    if (!tags || tags.length === 0) return null;
    return tags.map((t) => `${t.key}=${t.value}`).join(", ");
  }

  /** Inline "key: value, ..." rendering of the annotations map (or null if empty). */
  private formatAnnotationsInline(
    annotations?: Record<string, string>,
  ): string | null {
    if (!annotations) return null;
    const entries = Object.entries(annotations);
    if (entries.length === 0) return null;
    return entries.map(([k, v]) => `${k}: ${v}`).join(", ");
  }

  /**
   * Newline-separated tag list for chat channels.
   */
  private formatTagsList(
    tags?: Array<{ key: string; value: string; category?: string }>,
  ): string | null {
    if (!tags || tags.length === 0) return null;
    return tags.map((t) => `• \`${t.key}\` = ${t.value}`).join("\n");
  }

  private formatImpactedResources(
    resources?: string[],
  ): string | null {
    if (!resources || resources.length === 0) return null;
    return resources.map((r) => `• ${r}`).join("\n");
  }

  private formatPolicy(
    policy?: { name: string; description?: string; runbookUrl?: string },
  ): string | null {
    if (!policy) return null;
    const parts = [policy.name];
    if (policy.description) parts.push(policy.description);
    if (policy.runbookUrl) parts.push(`Runbook: ${policy.runbookUrl}`);
    return parts.join(" — ");
  }

  /**
   * Minimal HTML escaper for Telegram/HTML channel bodies and email HTML.
   * Escapes the OWASP-recommended set (& < > " ') so values are safe in both
   * text content and attribute contexts.
   */
  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Escape Slack mrkdwn control sequences in user-controlled text so alert
   * fields cannot inject mentions (@user/@channel/@everyone), broadcast pings
   * (<!everyone>), or deceptive inline links (<http://evil|click>). Applies to
   * text that will be placed inside mrkdwn/section blocks.
   */
  private escapeSlackMrkdwn(value: string): string {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /**
   * Escape Discord markdown control chars in user-controlled text so alert
   * fields cannot inject mentions (@everyone/@here/@role) or nested markdown.
   */
  private escapeDiscordMarkdown(value: string): string {
    return value.replace(/([*_`~|@<>])/g, "\\$1");
  }

  /**
   * Build the OpsGenie tags array from severity, rule name, priority, and any
   * comprehensive metadata tags.
   */
  private buildOpsGenieTags(notification: AlertNotification): string[] {
    const tags = new Set<string>();
    tags.add(notification.severity);
    tags.add(notification.alertRuleName);
    if (notification.priority) tags.add(notification.priority);
    for (const t of notification.tags || []) {
      tags.add(`${t.key}:${t.value}`);
    }
    return Array.from(tags);
  }

  /**
   * Build an HTML appendix for email bodies containing the comprehensive alert
   * metadata (priority/caption/query/tags/impacted-resources/policy) and the
   * snapshot image. Every user-controlled value is HTML-escaped to prevent
   * injection into the email body. When an inline SVG is available it is embedded
   * as a data: URI so the snapshot renders even when the snapshot URL is behind
   * auth (chat-channel image fetches cannot send a Bearer token). Returns an
   * empty string when there is nothing to add.
   */
  private buildEmailComprehensiveHtml(notification: AlertNotification): string {
    const esc = (v: string) => this.escapeHtml(v);
    const rows: Array<[string, string]> = [];
    if (notification.priority) rows.push(["Priority", esc(notification.priority)]);
    if (notification.caption) rows.push(["Caption", esc(notification.caption)]);
    if (notification.query) {
      rows.push([
        esc(`Query (${notification.queryLanguage || "query"})`),
        esc(notification.query),
      ]);
    }
    const tags = this.formatTagsInline(notification.tags);
    if (tags) rows.push(["Tags", esc(tags)]);
    if (notification.impactedResources?.length) {
      rows.push(["Impacted Resources", esc(notification.impactedResources.join(", "))]);
    }
    const policy = this.formatPolicy(notification.policy);
    if (policy) rows.push(["Policy", esc(policy)]);
    // Annotations + snapshot timestamp — keep the email's data set at parity with
    // the webhook payload (only the presentation differs per channel).
    const annotations = this.formatAnnotationsInline(notification.annotations);
    if (annotations) rows.push(["Annotations", esc(annotations)]);
    if (notification.snapshotGeneratedAt) {
      rows.push([
        "Snapshot Generated",
        esc(new Date(notification.snapshotGeneratedAt).toISOString()),
      ]);
    }

    // The graph is delivered as a PNG CID attachment (SVG can't be safely
    // attached to email); reference it inline via cid. Fall back to the snapshot
    // URL link when only the URL is available (no inline SVG to rasterize).
    const hasInline = Boolean(notification.snapshotSvg);
    const hasUrl = Boolean(notification.snapshotUrl);
    if (rows.length === 0 && !hasInline && !hasUrl) return "";

    const tableRows = rows
      .map(
        ([k, v]) =>
          `<tr><td style="padding:4px 12px 4px 0;color:#64748b;font-weight:600;vertical-align:top">${k}</td><td style="padding:4px 0;vertical-align:top">${v}</td></tr>`,
      )
      .join("");
    const snapshotImg = hasInline
      ? `<div style="margin-top:16px"><img src="cid:${SNAPSHOT_CID}" alt="Alert snapshot" style="max-width:100%;border:1px solid #e2e8f0;border-radius:8px"/></div>`
      : hasUrl
        ? `<div style="margin-top:16px"><a href="${esc(notification.snapshotUrl as string)}" style="font-size:12px;color:#3b82f6">View alert snapshot</a></div>`
        : "";
    return `<table style="margin-top:16px;border-collapse:collapse;font-size:13px">${tableRows}</table>${snapshotImg}`;
  }

  /**
   * Build the alert graph PNG CID attachment from the inline snapshot SVG.
   * SVG stays canonical/regenerable; PNG is derived only for delivery (email
   * clients block SVG attachments). Returns null when there is no SVG or
   * rasterization fails (the email still sends, without the image).
   */
  private buildSnapshotPngAttachment(
    notification: AlertNotification,
  ): EmailAttachment | null {
    if (!notification.snapshotSvg) return null;
    const png = svgToPngBuffer(notification.snapshotSvg);
    if (!png) return null;
    return {
      filename: "alert-snapshot.png",
      content: png,
      contentType: "image/png",
      cid: SNAPSHOT_CID,
    };
  }

  /**
   * Build Slack Block Kit section blocks for the comprehensive metadata so every
   * Slack alert shows caption/query/tags/impacted-resources/policy/priority and
   * the snapshot image when available.
   */
  private buildSlackComprehensiveBlocks(
    notification: AlertNotification,
  ): unknown[] {
    const esc = (v: string) => this.escapeSlackMrkdwn(v);
    const blocks: unknown[] = [];
    const priority = notification.priority
      ? `*Priority:* ${esc(notification.priority)}`
      : null;
    const caption = notification.caption ? `*Caption:*\n${esc(notification.caption)}` : null;
    if (priority || caption) {
      blocks.push({
        type: "section",
        fields: [priority, caption].filter(Boolean),
      });
    }
    const query = notification.query
      ? `*Query* (${esc(notification.queryLanguage || "query")}):\n\`\`\`${esc(notification.query)}\`\`\``
      : null;
    const tags = this.formatTagsList(notification.tags)
      ? `*Tags:*\n${this.formatTagsList(notification.tags)}`
      : null;
    if (query || tags) {
      blocks.push({
        type: "section",
        fields: [query, tags].filter(Boolean),
      });
    }
    const impacted = this.formatImpactedResources(notification.impactedResources);
    if (impacted) {
      blocks.push({
        type: "section",
        text: { type: "mrkdwn", text: `*Impacted Resources:*\n${impacted}` },
      });
    }
    const policy = this.formatPolicy(notification.policy);
    if (policy) {
      blocks.push({
        type: "section",
        text: { type: "mrkdwn", text: `*Policy:* ${esc(policy)}` },
      });
    }
    if (notification.snapshotUrl) {
      blocks.push({
        type: "image",
        title: { type: "plain_text", text: "Alert Snapshot", emoji: true },
        image_url: notification.snapshotUrl,
        alt_text: `Snapshot for ${notification.alertRuleName}`,
      });
    }
    return blocks;
  }

  /**
   * Build Discord embed fields for the comprehensive metadata.
   */
  private buildDiscordComprehensiveFields(
    notification: AlertNotification,
  ): Array<{ name: string; value: string; inline?: boolean }> {
    const esc = (v: string) => this.escapeDiscordMarkdown(v);
    const fields: Array<{ name: string; value: string; inline?: boolean }> = [];
    if (notification.priority) {
      fields.push({
        name: "Priority",
        value: esc(notification.priority),
        inline: true,
      });
    }
    const tags = this.formatTagsInline(notification.tags);
    if (tags) {
      fields.push({ name: "Tags", value: esc(tags), inline: false });
    }
    const impacted = notification.impactedResources?.length
      ? notification.impactedResources.join(", ")
      : null;
    if (impacted) {
      fields.push({
        name: "Impacted Resources",
        value: esc(impacted),
        inline: false,
      });
    }
    if (notification.policy) {
      fields.push({
        name: "Policy",
        value: esc(this.formatPolicy(notification.policy) || notification.policy.name),
        inline: false,
      });
    }
    if (notification.query) {
      fields.push({
        name: esc(`Query (${notification.queryLanguage || "query"})`),
        value: `\`${esc(notification.query)}\``,
        inline: false,
      });
    }
    return fields;
  }

  async send(
    channelType: string,
    config: NotificationChannelConfig,
    notification: AlertNotification,
  ): Promise<SendNotificationResult> {
    try {
      switch (channelType) {
        case "email":
          return this.sendEmail(config, notification);
        case "discord":
          return this.sendDiscord(config, notification);
        case "slack":
          return this.sendSlack(config, notification);
        case "msteams":
          return this.sendMSTeams(config, notification);
        case "zoom":
          return this.sendZoom(config, notification);
        case "telegram":
          return this.sendTelegram(config, notification);
        case "webhook":
          return this.sendWebhook(config, notification);
        case "pagerduty":
          return this.sendPagerDuty(config, notification);
        case "teams": // Legacy alias for msteams
          return this.sendMSTeams(
            { ...config, msteams: config.teams },
            notification,
          );
        case "opsgenie":
          return this.sendOpsGenie(config, notification);
        case "servicenow":
          return this.sendServiceNow(config, notification);
        case "jira":
          return this.sendJira(config, notification);
        default:
          return {
            success: false,
            channelId: "",
            channelType,
            error: `Unsupported channel type: ${channelType}`,
          };
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      this.logger.error(
        `Failed to send notification via ${channelType}: ${errorMessage}`,
      );
      return {
        success: false,
        channelId: "",
        channelType,
        error: errorMessage,
      };
    }
  }

  async sendToMultipleChannels(
    channels: Array<{
      type: string;
      config: NotificationChannelConfig;
      id: string;
    }>,
    notification: AlertNotification,
  ): Promise<SendNotificationResult[]> {
    const results = await Promise.allSettled(
      channels.map(async (channel) => {
        const result = await this.send(
          channel.type,
          channel.config,
          notification,
        );
        return { ...result, channelId: channel.id };
      }),
    );

    return results.map((result) => {
      if (result.status === "fulfilled") {
        return result.value;
      }
      return {
        success: false,
        channelId: "",
        channelType: "unknown",
        error: result.reason?.message || "Failed to send notification",
      };
    });
  }

  private async sendEmail(
    config: NotificationChannelConfig,
    notification: AlertNotification,
  ): Promise<SendNotificationResult> {
    if (!config.email) {
      return {
        success: false,
        channelId: "",
        channelType: "email",
        error: "Email configuration is missing",
      };
    }

    if (!config.email.recipients || config.email.recipients.length === 0) {
      return {
        success: false,
        channelId: "",
        channelType: "email",
        error: "No recipients configured",
      };
    }

    // Use per-channel SMTP if smtpHost is configured; otherwise fall back to global EmailService
    if (config.email.smtpHost) {
      return this.sendEmailViaCustomSmtp(config.email, notification);
    }

    if (!this.emailService) {
      return {
        success: false,
        channelId: "",
        channelType: "email",
        error: "EmailService not available and no per-channel SMTP configured",
      };
    }

    try {
      // Render the standard alert-notification template, then append the
      // comprehensive metadata + snapshot (escaped, with inline SVG data URI)
      // so the default email path delivers the same payload as chat channels.
      const rendered = this.emailService.renderAlertNotificationHtml({
        alertInstanceId: notification.alertInstanceId,
        alertRuleId: notification.alertRuleId,
        alertRuleName: notification.alertRuleName,
        severity: notification.severity,
        status: notification.status,
        title: notification.title,
        description: notification.description,
        currentValue: notification.currentValue,
        threshold: notification.threshold,
        labels: notification.labels,
        startsAt: notification.startsAt,
        endsAt: notification.endsAt,
        fingerprint: notification.fingerprint,
      });
      const comprehensiveHtml = this.buildEmailComprehensiveHtml(notification);
      const finalHtml = comprehensiveHtml
        ? `${rendered.html}${comprehensiveHtml}`
        : rendered.html;
      const snapshotAttachment = this.buildSnapshotPngAttachment(notification);
      const attachments = snapshotAttachment ? [snapshotAttachment] : undefined;

      let lastError: string | undefined;
      let anySuccess = false;
      for (const recipient of config.email.recipients) {
        const result = await this.emailService.sendRawHtmlEmail(
          recipient,
          rendered.subject,
          finalHtml,
          attachments,
        );
        if (result.success) {
          anySuccess = true;
        } else {
          lastError = result.error;
        }
      }

      if (!anySuccess) {
        return {
          success: false,
          channelId: "",
          channelType: "email",
          error: lastError || "Failed to send alert email",
        };
      }

      this.logger.log(
        `[EMAIL] Alert sent to ${config.email.recipients.join(", ")}: ${notification.title}`,
      );
      return { success: true, channelId: "", channelType: "email" };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      return {
        success: false,
        channelId: "",
        channelType: "email",
        error: errorMessage,
      };
    }
  }

  private async sendEmailViaCustomSmtp(
    emailConfig: NonNullable<NotificationChannelConfig["email"]>,
    notification: AlertNotification,
  ): Promise<SendNotificationResult> {
    try {
      // The channel owner chooses this host, so it must not reach internal services.
      await assertPublicHost(emailConfig.smtpHost ?? "");

      const transporter = nodemailer.createTransport({
        host: emailConfig.smtpHost,
        port: emailConfig.smtpPort || 587,
        secure: emailConfig.smtpSecure ?? false,
        auth:
          emailConfig.smtpUser && emailConfig.smtpPassword
            ? {
                user: emailConfig.smtpUser,
                pass: emailConfig.smtpPassword,
              }
            : undefined,
      });

      // Use the alert-notification.hbs Handlebars template via EmailService
      let html: string;
      let subject: string;
      if (this.emailService) {
        const rendered = this.emailService.renderAlertNotificationHtml({
          alertInstanceId: notification.alertInstanceId,
          alertRuleId: notification.alertRuleId,
          alertRuleName: notification.alertRuleName,
          severity: notification.severity,
          status: notification.status,
          title: notification.title,
          description: notification.description,
          currentValue: notification.currentValue,
          threshold: notification.threshold,
          labels: notification.labels,
          startsAt: notification.startsAt,
          endsAt: notification.endsAt,
          fingerprint: notification.fingerprint,
        });
        html = rendered.html;
        subject = rendered.subject;
      } else {
        // Fallback: plain inline HTML if EmailService is not wired (escaped).
        const statusText = notification.status === "firing" ? "FIRING" : "RESOLVED";
        subject = `[${this.appName}] ${notification.severity.toUpperCase()}: ${this.escapeHtml(notification.alertRuleName)} — ${statusText}`;
        html = `<p><strong>${this.escapeHtml(notification.title)}</strong></p><p>${this.escapeHtml(notification.description)}</p><p>Status: ${statusText} | Severity: ${this.escapeHtml(notification.severity.toUpperCase())} | Value: ${notification.currentValue} / Threshold: ${notification.threshold}</p>`;
      }

      // Use custom subject if configured, otherwise use rendered/fallback subject
      const finalSubject = emailConfig.subject
        ? this.substituteTemplatePlaceholders(emailConfig.subject, notification)
        : subject;

      // Append comprehensive metadata + snapshot image to the email body when
      // available, so email recipients get the same visual context as chat
      // channels even before the alert-notification.hbs template is extended.
      const comprehensiveHtml = this.buildEmailComprehensiveHtml(notification);
      const finalHtml = comprehensiveHtml ? `${html}${comprehensiveHtml}` : html;
      const snapshotAttachment = this.buildSnapshotPngAttachment(notification);

      await transporter.sendMail({
        from: emailConfig.fromEmail
          ? `"${emailConfig.fromName || this.appName}" <${emailConfig.fromEmail}>`
          : undefined,
        to: emailConfig.recipients.join(", "),
        cc: emailConfig.cc?.length ? emailConfig.cc.join(", ") : undefined,
        bcc: emailConfig.bcc?.length ? emailConfig.bcc.join(", ") : undefined,
        subject: finalSubject,
        html: finalHtml,
        attachments: snapshotAttachment
          ? [
              {
                filename: snapshotAttachment.filename,
                content: snapshotAttachment.content,
                contentType: snapshotAttachment.contentType,
                cid: snapshotAttachment.cid,
              },
            ]
          : undefined,
      });

      this.logger.log(
        `[EMAIL/SMTP] Alert sent to ${emailConfig.recipients.join(", ")} via ${emailConfig.smtpHost}: ${notification.title}`,
      );
      return { success: true, channelId: "", channelType: "email" };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      return {
        success: false,
        channelId: "",
        channelType: "email",
        error: `SMTP error (${emailConfig.smtpHost}): ${errorMessage}`,
      };
    }
  }

  private async sendDiscord(
    config: NotificationChannelConfig,
    notification: AlertNotification,
  ): Promise<SendNotificationResult> {
    if (!config.discord?.webhookUrl) {
      return {
        success: false,
        channelId: "",
        channelType: "discord",
        error: "Discord webhook URL is missing",
      };
    }

    const statusEmoji = notification.status === "firing" ? "🔥" : "✅";
    const statusText = notification.status === "firing" ? "FIRING" : "RESOLVED";
    // Discord uses decimal color (0-16777215)
    const color =
      config.discord.embedColor ??
      this.getSeverityColorDecimal(notification.severity);

    const mentionContent =
      config.discord.mentionRoles && config.discord.mentionRoles.length > 0
        ? config.discord.mentionRoles.map((r) => `<@&${r}>`).join(" ") + " "
        : "";

    const captionLine = notification.caption ? `\n\n*${notification.caption}*` : "";
    const payload = {
      username: config.discord.username || this.appName,
      avatar_url: config.discord.avatarUrl || undefined,
      content: mentionContent || undefined,
      embeds: [
        {
          title: `${statusEmoji} ${notification.title}`,
          description: `${notification.description}${captionLine}`,
          color,
          fields: [
            { name: "Status", value: statusText, inline: true },
            {
              name: "Severity",
              value: notification.severity.toUpperCase(),
              inline: true,
            },
            ...(notification.priority
              ? [
                  {
                    name: "Priority",
                    value: notification.priority,
                    inline: true,
                  },
                ]
              : []),
            {
              name: "Alert Rule",
              value: notification.alertRuleName,
              inline: true,
            },
            {
              name: "Current Value",
              value: String(notification.currentValue),
              inline: true,
            },
            {
              name: "Threshold",
              value: String(notification.threshold),
              inline: true,
            },
            {
              name: "Started At",
              value: notification.startsAt.toISOString(),
              inline: true,
            },
            ...(notification.endsAt
              ? [
                  {
                    name: "Ended At",
                    value: notification.endsAt.toISOString(),
                    inline: true,
                  },
                ]
              : []),
            ...this.buildDiscordComprehensiveFields(notification),
          ],
          footer: { text: this.appName },
          timestamp: notification.startsAt.toISOString(),
          url: `${this.appUrl}/alerts/${notification.alertInstanceId}`,
          ...(notification.snapshotUrl
            ? { image: { url: notification.snapshotUrl } }
            : {}),
        },
      ],
    };

    try {
      const blocked = await this.guardFetchUrl(config.discord.webhookUrl, "discord");
      if (blocked) return { success: false, channelId: "", channelType: "discord", error: blocked };
      const response = await fetch(config.discord.webhookUrl, {
        method: "POST",
        redirect: "manual", // SSRF: do not follow redirects to internal hosts
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      // Discord returns 204 No Content on success
      if (!response.ok) {
        const errorText = await response.text();
        return {
          success: false,
          channelId: "",
          channelType: "discord",
          error: `Discord webhook error: ${response.status} - ${errorText}`,
        };
      }

      return { success: true, channelId: "", channelType: "discord" };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      return {
        success: false,
        channelId: "",
        channelType: "discord",
        error: errorMessage,
      };
    }
  }

  private async sendSlack(
    config: NotificationChannelConfig,
    notification: AlertNotification,
  ): Promise<SendNotificationResult> {
    if (!config.slack?.webhookUrl) {
      return {
        success: false,
        channelId: "",
        channelType: "slack",
        error: "Slack webhook URL is missing",
      };
    }

    const color = this.getSeverityColor(notification.severity);
    const statusEmoji =
      notification.status === "firing" ? ":fire:" : ":white_check_mark:";
    const statusText = notification.status === "firing" ? "FIRING" : "RESOLVED";
    const buttonStyle =
      notification.status === "firing" ? "danger" : "primary";

    // Block Kit format (current Slack standard — attachments are soft-deprecated)
    const payload = {
      // Fallback text for notifications and unfurls
      text: `${statusEmoji} *${notification.title}* — ${statusText}`,
      username: config.slack.username || this.appName,
      icon_emoji: config.slack.iconEmoji || ":bell:",
      channel: config.slack.channel,
      blocks: [
        // Header
        {
          type: "header",
          text: {
            type: "plain_text",
            text: `${statusEmoji} ${notification.title}`,
            emoji: true,
          },
        },
        // Status + severity + priority row
        {
          type: "section",
          fields: [
            {
              type: "mrkdwn",
              text: `*Status:*\n${statusText}`,
            },
            {
              type: "mrkdwn",
              text: `*Severity:*\n${notification.severity.toUpperCase()}`,
            },
            ...(notification.priority
              ? [
                  {
                    type: "mrkdwn",
                    text: `*Priority:*\n${notification.priority}`,
                  },
                ]
              : []),
            {
              type: "mrkdwn",
              text: `*Alert Rule:*\n${notification.alertRuleName}`,
            },
            {
              type: "mrkdwn",
              text: `*Value / Threshold:*\n${notification.currentValue} / ${notification.threshold}`,
            },
          ],
        },
        // Description
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: notification.caption
              ? `${notification.description}\n\n_${notification.caption}_`
              : notification.description,
          },
        },
        // Comprehensive metadata (caption/query/tags/impacted/policy/snapshot)
        ...this.buildSlackComprehensiveBlocks(notification),
        // Timestamp context
        {
          type: "context",
          elements: [
            {
              type: "mrkdwn",
              text: [
                `*Started:* ${notification.startsAt.toISOString()}`,
                notification.endsAt
                  ? `*Ended:* ${notification.endsAt.toISOString()}`
                  : null,
                `*Powered by:* ${this.appName}`,
              ]
                .filter(Boolean)
                .join("  |  "),
            },
          ],
        },
        // Colored divider via attachment (color bar at bottom)
        {
          type: "divider",
        },
        // Action button
        {
          type: "actions",
          elements: [
            {
              type: "button",
              text: { type: "plain_text", text: "View Alert", emoji: true },
              url: `${this.appUrl}/alerts/${notification.alertInstanceId}`,
              style: buttonStyle,
            },
          ],
        },
      ],
      // Keep one attachment for the colored left border (still supported)
      attachments: [
        {
          color,
          fallback: `${notification.title} — ${statusText}`,
        },
      ],
    };

    try {
      const blocked = await this.guardFetchUrl(config.slack.webhookUrl, "slack");
      if (blocked) return { success: false, channelId: "", channelType: "slack", error: blocked };
      const response = await fetch(config.slack.webhookUrl, {
        method: "POST",
        redirect: "manual", // SSRF: do not follow redirects to internal hosts
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        return {
          success: false,
          channelId: "",
          channelType: "slack",
          error: `Slack API error: ${response.status} - ${errorText}`,
        };
      }

      return { success: true, channelId: "", channelType: "slack" };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      return {
        success: false,
        channelId: "",
        channelType: "slack",
        error: errorMessage,
      };
    }
  }

  private async sendMSTeams(
    config: NotificationChannelConfig,
    notification: AlertNotification,
  ): Promise<SendNotificationResult> {
    const teamsConfig = config.msteams || config.teams;
    if (!teamsConfig?.webhookUrl) {
      return {
        success: false,
        channelId: "",
        channelType: "msteams",
        error: "MS Teams webhook URL is missing",
      };
    }

    const severityColor = this.getSeverityColor(notification.severity);
    const statusText = notification.status === "firing" ? "FIRING" : "RESOLVED";
    const statusEmoji = notification.status === "firing" ? "🔴" : "✅";
    const cardTitle = config.msteams?.title || `${this.appName} Alert`;

    // Adaptive Card format — required for Power Automate Workflow webhooks
    // (Office 365 Connectors retired April 30, 2026)
    const payload = {
      type: "message",
      attachments: [
        {
          contentType: "application/vnd.microsoft.card.adaptive",
          contentUrl: null,
          content: {
            $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
            type: "AdaptiveCard",
            version: "1.5",
            body: [
              // Title bar with colored strip
              {
                type: "ColumnSet",
                style:
                  notification.severity === "critical"
                    ? "attention"
                    : notification.severity === "warning"
                      ? "warning"
                      : "default",
                bleed: true,
                columns: [
                  {
                    type: "Column",
                    width: "stretch",
                    items: [
                      {
                        type: "TextBlock",
                        text: `${statusEmoji} ${cardTitle}`,
                        weight: "Bolder",
                        size: "Medium",
                        color: "Light",
                      },
                    ],
                  },
                ],
              },
              // Alert name + description
              {
                type: "TextBlock",
                text: notification.title,
                weight: "Bolder",
                size: "Large",
                wrap: true,
                spacing: "Medium",
              },
              {
                type: "TextBlock",
                text: notification.description,
                wrap: true,
                color: "Default",
                isSubtle: true,
              },
              // Key facts
              {
                type: "FactSet",
                spacing: "Medium",
                facts: [
                  { title: "Status", value: statusText },
                  {
                    title: "Severity",
                    value: notification.severity.toUpperCase(),
                  },
                  ...(notification.priority
                    ? [{ title: "Priority", value: notification.priority }]
                    : []),
                  { title: "Alert Rule", value: notification.alertRuleName },
                  {
                    title: "Value / Threshold",
                    value: `${notification.currentValue} / ${notification.threshold}`,
                  },
                  {
                    title: "Started At",
                    value: notification.startsAt.toISOString(),
                  },
                  ...(notification.endsAt
                    ? [
                        {
                          title: "Ended At",
                          value: notification.endsAt.toISOString(),
                        },
                      ]
                    : []),
                  ...(notification.caption
                    ? [{ title: "Caption", value: notification.caption }]
                    : []),
                  ...(notification.query
                    ? [
                        {
                          title: `Query (${notification.queryLanguage || "query"})`,
                          value: notification.query,
                        },
                      ]
                    : []),
                  ...(this.formatTagsInline(notification.tags)
                    ? [
                        {
                          title: "Tags",
                          value: this.formatTagsInline(notification.tags) as string,
                        },
                      ]
                    : []),
                  ...(notification.impactedResources?.length
                    ? [
                        {
                          title: "Impacted Resources",
                          value: notification.impactedResources.join(", "),
                        },
                      ]
                    : []),
                  ...(notification.policy
                    ? [
                        {
                          title: "Policy",
                          value: this.formatPolicy(notification.policy) as string,
                        },
                      ]
                    : []),
                ],
              },
              // Snapshot image
              ...(notification.snapshotUrl
                ? [
                    {
                      type: "Image",
                      url: notification.snapshotUrl,
                      altText: `Snapshot for ${notification.alertRuleName}`,
                      size: "Medium",
                    },
                  ]
                : []),
            ],
            actions: [
              {
                type: "Action.OpenUrl",
                title: "View Alert",
                url: `${this.appUrl}/alerts/${notification.alertInstanceId}`,
                style: "destructive",
              },
            ],
            // Accessibility: msteams renderer uses this for notification text
            msteams: {
              width: "Full",
            },
          },
        },
      ],
    };

    this.logger.debug(
      `[MSTEAMS] Severity color for theming: ${severityColor}`,
    );

    try {
      const blocked = await this.guardFetchUrl(teamsConfig.webhookUrl, "msteams");
      if (blocked) return { success: false, channelId: "", channelType: "msteams", error: blocked };
      const response = await fetch(teamsConfig.webhookUrl, {
        method: "POST",
        redirect: "manual", // SSRF: do not follow redirects to internal hosts
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        return {
          success: false,
          channelId: "",
          channelType: "msteams",
          error: `MS Teams webhook error: ${response.status} - ${errorText}`,
        };
      }

      return { success: true, channelId: "", channelType: "msteams" };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      return {
        success: false,
        channelId: "",
        channelType: "msteams",
        error: errorMessage,
      };
    }
  }

  private async sendZoom(
    config: NotificationChannelConfig,
    notification: AlertNotification,
  ): Promise<SendNotificationResult> {
    if (!config.zoom?.webhookUrl) {
      return {
        success: false,
        channelId: "",
        channelType: "zoom",
        error: "Zoom webhook URL is missing. Please edit the channel and enter the Zoom incoming webhook URL.",
      };
    }

    const statusText =
      notification.status === "firing" ? "🔥 FIRING" : "✅ RESOLVED";
    const color =
      notification.status === "firing" ? "#ef4444" : "#22c55e";

    // Zoom Incoming Webhook with ?format=fields expects a flat key-value object.
    // Each key becomes a field label, each value is displayed as a string.
    // Ref: uptime-kuma server/notification-providers/zoom.js
    const data: Record<string, string> = {
      State: statusText,
      Alert: notification.alertRuleName,
      Title: notification.title,
      Description: notification.description,
      Severity: notification.severity.toUpperCase(),
      "Current Value": notification.currentValue.toString(),
      Threshold: notification.threshold.toString(),
    };
    // Comprehensive metadata (same fields as the other channels).
    if (notification.priority) data["Priority"] = notification.priority;
    if (notification.caption) data["Caption"] = notification.caption;
    if (notification.query)
      data[`Query (${notification.queryLanguage || "query"})`] = notification.query;
    const tags = this.formatTagsInline(notification.tags);
    if (tags) data["Tags"] = tags;
    if (notification.impactedResources?.length)
      data["Impacted Resources"] = notification.impactedResources.join(", ");
    const policy = this.formatPolicy(notification.policy);
    if (policy) data["Policy"] = policy;
    if (notification.snapshotUrl) data["Snapshot"] = notification.snapshotUrl;
    data["color"] = color; // color must be last — some webhook parsers only apply it if last

    // Append ?format=fields (clean duplicates first)
    let webhookUrl = config.zoom.webhookUrl.replace(/[?&]format=fields/g, "");
    webhookUrl += (webhookUrl.includes("?") ? "&" : "?") + "format=fields";

    // Build headers — additional headers from config come first,
    // then authToken field adds Authorization: Bearer {token} if not already set
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (config.zoom.headers && typeof config.zoom.headers === "object") {
      Object.assign(headers, config.zoom.headers);
    }

    // authToken (dedicated field) — only applied if Authorization not already in headers
    if (config.zoom.authToken && !headers["Authorization"]) {
      headers["Authorization"] = `Bearer ${config.zoom.authToken}`;
    }

    try {
      const blocked = await this.guardFetchUrl(webhookUrl, "zoom");
      if (blocked) return { success: false, channelId: "", channelType: "zoom", error: blocked };
      const response = await fetch(webhookUrl, {
        method: "POST",
        redirect: "manual", // SSRF: do not follow redirects to internal hosts
        headers,
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorText = await response.text();
        return {
          success: false,
          channelId: "",
          channelType: "zoom",
          error: `Zoom webhook error: ${response.status} - ${errorText}`,
        };
      }

      return { success: true, channelId: "", channelType: "zoom" };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      return {
        success: false,
        channelId: "",
        channelType: "zoom",
        error: errorMessage,
      };
    }
  }

  private async sendTelegram(
    config: NotificationChannelConfig,
    notification: AlertNotification,
  ): Promise<SendNotificationResult> {
    if (!config.telegram?.botToken || !config.telegram?.chatId) {
      return {
        success: false,
        channelId: "",
        channelType: "telegram",
        error: "Telegram bot token or chat ID is missing",
      };
    }

    const statusEmoji = notification.status === "firing" ? "🔥" : "✅";
    const statusText = notification.status === "firing" ? "FIRING" : "RESOLVED";

    // Build message in HTML format
    const captionLine = notification.caption
      ? `\n<i>${this.escapeHtml(notification.caption)}</i>\n`
      : "";
    const priorityLine = notification.priority
      ? `\n<b>Priority:</b> ${this.escapeHtml(notification.priority)}`
      : "";
    const queryLine = notification.query
      ? `\n<b>Query (${this.escapeHtml(notification.queryLanguage || "query")}):</b> <code>${this.escapeHtml(notification.query)}</code>`
      : "";
    const tagsLine = this.formatTagsInline(notification.tags)
      ? `\n<b>Tags:</b> ${this.escapeHtml(this.formatTagsInline(notification.tags) as string)}`
      : "";
    const impactedLine = notification.impactedResources?.length
      ? `\n<b>Impacted Resources:</b> ${this.escapeHtml(notification.impactedResources.join(", "))}`
      : "";
    const policyLine = notification.policy
      ? `\n<b>Policy:</b> ${this.escapeHtml(this.formatPolicy(notification.policy) as string)}`
      : "";
    const snapshotLine = notification.snapshotUrl
      ? `\n\n<a href="${this.escapeHtml(notification.snapshotUrl)}">📸 Alert Snapshot</a>`
      : "";

    const message = `
<b>${statusEmoji} ${this.escapeHtml(notification.title)}</b>

<b>Alert:</b> ${this.escapeHtml(notification.alertRuleName)}
<b>Status:</b> ${statusText}
<b>Severity:</b> ${notification.severity.toUpperCase()}${priorityLine}
<b>Current Value:</b> ${notification.currentValue}
<b>Threshold:</b> ${notification.threshold}
<b>Started:</b> ${notification.startsAt.toISOString()}
${notification.endsAt ? `<b>Ended:</b> ${notification.endsAt.toISOString()}` : ""}${queryLine}${tagsLine}${impactedLine}${policyLine}

${captionLine}${this.escapeHtml(notification.description)}${snapshotLine}

<a href="${this.appUrl}/alerts/${notification.alertInstanceId}">View Alert</a>
    `.trim();

    const apiUrl = `https://api.telegram.org/bot${config.telegram.botToken}/sendMessage`;
    const payload = {
      chat_id: config.telegram.chatId,
      text: message,
      parse_mode: config.telegram.parseMode || "HTML",
      disable_notification: config.telegram.disableNotification || false,
      // Bot API 7.0+: replaces deprecated disable_web_page_preview
      link_preview_options: {
        is_disabled: true,
      },
    };

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const responseData = await response.json();

      if (!response.ok || !responseData.ok) {
        return {
          success: false,
          channelId: "",
          channelType: "telegram",
          error: `Telegram API error: ${responseData.description || response.status}`,
        };
      }

      return {
        success: true,
        channelId: "",
        channelType: "telegram",
        response: responseData,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      return {
        success: false,
        channelId: "",
        channelType: "telegram",
        error: errorMessage,
      };
    }
  }

  private async sendWebhook(
    config: NotificationChannelConfig,
    notification: AlertNotification,
  ): Promise<SendNotificationResult> {
    if (!config.webhook?.url) {
      return {
        success: false,
        channelId: "",
        channelType: "webhook",
        error: "Webhook URL is missing",
      };
    }

    const wh = config.webhook;
    const contentType = wh.contentType || "json";
    const retryCount = Math.min(wh.retryCount ?? 0, 3);

    // ── Build request body ──────────────────────────────────────────────────
    let rawBody: string;

    if (wh.bodyTemplate) {
      rawBody = this.substituteTemplatePlaceholders(wh.bodyTemplate, notification);
    } else {
      // Default Alertmanager-compatible payload, extended with comprehensive
      // alert metadata (priority/caption/query/tags/impactedResources/policy)
      // and the snapshot image artifact.
      const defaultPayload = {
        version: "1.0",
        groupKey: notification.fingerprint,
        status: notification.status,
        receiver: "webhook",
        alerts: [
          {
            status: notification.status,
            labels: {
              alertname: notification.alertRuleName,
              severity: notification.severity,
              ...(notification.priority ? { priority: notification.priority } : {}),
              ...notification.labels,
            },
            annotations: {
              ...notification.annotations,
              ...(notification.caption ? { caption: notification.caption } : {}),
              ...(notification.query ? { query: notification.query } : {}),
              ...(notification.snapshotUrl ? { snapshotUrl: notification.snapshotUrl } : {}),
            },
            startsAt: notification.startsAt.toISOString(),
            endsAt: notification.endsAt?.toISOString(),
            fingerprint: notification.fingerprint,
            values: {
              current: notification.currentValue,
              threshold: notification.threshold,
            },
            // Comprehensive-metadata extension (telemetryflow-specific)
            ...(notification.tags ? { tags: notification.tags } : {}),
            ...(notification.impactedResources
              ? { impactedResources: notification.impactedResources }
              : {}),
            ...(notification.policy ? { policy: notification.policy } : {}),
            ...(notification.snapshotUrl
              ? { snapshotUrl: notification.snapshotUrl }
              : {}),
            // Deliver the generated graph as a PNG data URI so webhook consumers
            // get the image WITHOUT authenticating against the gated snapshot URL
            // and WITHOUT handling SVG (which they can't safely render/trust). The
            // canonical SVG is kept as a regenerable reference field.
            ...(notification.snapshotSvg
              ? (() => {
                  const pngDataUri = svgToPngDataUri(notification.snapshotSvg);
                  return {
                    snapshotSvg: notification.snapshotSvg,
                    ...(pngDataUri ? { snapshotPng: pngDataUri } : {}),
                  };
                })()
              : {}),
            ...(notification.snapshotGeneratedAt
              ? { snapshotGeneratedAt: notification.snapshotGeneratedAt.toISOString() }
              : {}),
            ...(notification.queryLanguage
              ? { queryLanguage: notification.queryLanguage }
              : {}),
          },
        ],
        externalURL: this.appUrl,
      };
      rawBody = JSON.stringify(defaultPayload);
    }

    // Encode body by content-type
    let encodedBody: string;
    let contentTypeHeader: string;

    if (contentType === "form") {
      // Parse JSON first, then encode as form-urlencoded
      contentTypeHeader = "application/x-www-form-urlencoded";
      try {
        const obj = JSON.parse(rawBody) as Record<string, unknown>;
        encodedBody = Object.entries(obj)
          .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
          .join("&");
      } catch {
        encodedBody = rawBody;
      }
    } else if (contentType === "text") {
      contentTypeHeader = "text/plain";
      encodedBody = rawBody;
    } else {
      // JSON (default)
      contentTypeHeader = "application/json";
      // Ensure valid JSON if using body template
      if (wh.bodyTemplate) {
        try {
          JSON.parse(rawBody); // validate
          encodedBody = rawBody;
        } catch {
          encodedBody = rawBody; // send as-is if invalid
        }
      } else {
        encodedBody = rawBody;
      }
    }

    // ── Build headers ───────────────────────────────────────────────────────
    const headers: Record<string, string> = {
      "Content-Type": contentTypeHeader,
      ...wh.headers,
    };

    // Authentication
    const authType = wh.authType || "none";
    if (authType === "bearer" && wh.authToken) {
      headers["Authorization"] = `Bearer ${wh.authToken}`;
    } else if (authType === "basic" && wh.basicAuth) {
      const credentials = Buffer.from(
        `${wh.basicAuth.username}:${wh.basicAuth.password}`,
      ).toString("base64");
      headers["Authorization"] = `Basic ${credentials}`;
    } else if (authType === "apikey" && wh.apiKey?.value) {
      headers[wh.apiKey.header || "X-Api-Key"] = wh.apiKey.value;
    }

    // HMAC-SHA256 signing
    if (wh.signingSecret) {
      const signature = crypto
        .createHmac("sha256", wh.signingSecret)
        .update(encodedBody)
        .digest("hex");
      headers[wh.signingHeader || "X-Webhook-Signature"] = `sha256=${signature}`;
    }

    // ── SSRF guard (once, before the retry loop) ─────────────────────────────
    const webhookBlocked = await this.guardFetchUrl(wh.url, "webhook");
    if (webhookBlocked) {
      return { success: false, channelId: "", channelType: "webhook", error: webhookBlocked };
    }

    // ── Send with retry ─────────────────────────────────────────────────────
    let lastError = "";
    for (let attempt = 0; attempt <= retryCount; attempt++) {
      try {
        const response = await fetch(wh.url, {
          method: wh.method || "POST",
          redirect: "manual", // SSRF: do not follow redirects to internal hosts
          headers,
          body: wh.method === "GET" ? undefined : encodedBody,
        });

        if (!response.ok) {
          const errorText = await response.text();
          lastError = `Webhook error: ${response.status} - ${errorText}`;
          if (attempt < retryCount) {
            this.logger.warn(
              `[WEBHOOK] Attempt ${attempt + 1} failed (${response.status}), retrying...`,
            );
            await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
            continue;
          }
          return { success: false, channelId: "", channelType: "webhook", error: lastError };
        }

        if (attempt > 0) {
          this.logger.log(`[WEBHOOK] Succeeded after ${attempt + 1} attempts`);
        }
        return { success: true, channelId: "", channelType: "webhook" };
      } catch (error) {
        lastError = error instanceof Error ? error.message : "Unknown error";
        if (attempt < retryCount) {
          this.logger.warn(
            `[WEBHOOK] Attempt ${attempt + 1} failed (${lastError}), retrying...`,
          );
          await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
          continue;
        }
        return { success: false, channelId: "", channelType: "webhook", error: lastError };
      }
    }

    return { success: false, channelId: "", channelType: "webhook", error: lastError };
  }

  private async sendPagerDuty(
    config: NotificationChannelConfig,
    notification: AlertNotification,
  ): Promise<SendNotificationResult> {
    if (!config.pagerduty?.integrationKey) {
      return {
        success: false,
        channelId: "",
        channelType: "pagerduty",
        error: "PagerDuty integration key is missing",
      };
    }

    const eventAction =
      notification.status === "firing" ? "trigger" : "resolve";
    const severity =
      config.pagerduty.severity ||
      this.mapToPagerDutySeverity(notification.severity);

    const payload = {
      routing_key: config.pagerduty.integrationKey,
      event_action: eventAction,
      dedup_key: notification.fingerprint,
      payload: {
        summary: notification.title,
        severity,
        source: this.appName,
        timestamp: notification.startsAt.toISOString(),
        custom_details: {
          description: notification.description,
          currentValue: notification.currentValue,
          threshold: notification.threshold,
          alertRuleName: notification.alertRuleName,
          ...(notification.priority ? { priority: notification.priority } : {}),
          ...(notification.caption ? { caption: notification.caption } : {}),
          ...(notification.query ? { query: notification.query } : {}),
          labels: notification.labels,
          annotations: notification.annotations,
          ...(notification.tags ? { tags: notification.tags } : {}),
          ...(notification.impactedResources
            ? { impactedResources: notification.impactedResources }
            : {}),
          ...(notification.policy ? { policy: notification.policy } : {}),
          ...(notification.snapshotUrl
            ? { snapshotUrl: notification.snapshotUrl }
            : {}),
        },
      },
      links: [
        {
          href: `${this.appUrl}/alerts/${notification.alertInstanceId}`,
          text: "View Alert in TelemetryFlow",
        },
        ...(notification.snapshotUrl
          ? [{ href: notification.snapshotUrl, text: "Alert Snapshot" }]
          : []),
      ],
    };

    try {
      const response = await fetch("https://events.pagerduty.com/v2/enqueue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const responseData = await response.json();

      if (!response.ok) {
        return {
          success: false,
          channelId: "",
          channelType: "pagerduty",
          error: `PagerDuty API error: ${response.status} - ${JSON.stringify(responseData)}`,
        };
      }

      return {
        success: true,
        channelId: "",
        channelType: "pagerduty",
        response: responseData,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      return {
        success: false,
        channelId: "",
        channelType: "pagerduty",
        error: errorMessage,
      };
    }
  }

  private async sendOpsGenie(
    config: NotificationChannelConfig,
    notification: AlertNotification,
  ): Promise<SendNotificationResult> {
    if (!config.opsgenie?.apiKey) {
      return {
        success: false,
        channelId: "",
        channelType: "opsgenie",
        error: "OpsGenie API key is missing",
      };
    }

    const apiUrl =
      config.opsgenie.apiUrl || "https://api.opsgenie.com/v2/alerts";
    // Prefer the alert-level priority (P1-P5) when available, falling back to
    // the channel-configured or severity-derived priority.
    const priority =
      notification.priority ||
      config.opsgenie.priority ||
      this.mapToOpsGeniePriority(notification.severity);

    if (notification.status === "firing") {
      const payload = {
        message: notification.title,
        alias: notification.fingerprint,
        description: notification.description,
        priority,
        source: this.appName,
        tags: this.buildOpsGenieTags(notification),
        details: {
          currentValue: notification.currentValue.toString(),
          threshold: notification.threshold.toString(),
          ...(notification.caption ? { caption: notification.caption } : {}),
          ...(notification.query ? { query: notification.query } : {}),
          ...(notification.policy ? { policy: notification.policy.name } : {}),
          ...(notification.snapshotUrl
            ? { snapshotUrl: notification.snapshotUrl }
            : {}),
          ...notification.labels,
        },
        entity: notification.alertRuleName,
        ...(notification.impactedResources?.length
          ? { impactedResources: notification.impactedResources }
          : {}),
      };

      try {
        const blocked = await this.guardFetchUrl(apiUrl, "opsgenie");
        if (blocked) return { success: false, channelId: "", channelType: "opsgenie", error: blocked };
        const response = await fetch(apiUrl, {
          method: "POST",
          redirect: "manual", // SSRF: do not follow redirects to internal hosts
          headers: {
            "Content-Type": "application/json",
            Authorization: `GenieKey ${config.opsgenie.apiKey}`,
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const errorText = await response.text();
          return {
            success: false,
            channelId: "",
            channelType: "opsgenie",
            error: `OpsGenie API error: ${response.status} - ${errorText}`,
          };
        }

        return { success: true, channelId: "", channelType: "opsgenie" };
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        return {
          success: false,
          channelId: "",
          channelType: "opsgenie",
          error: errorMessage,
        };
      }
    } else {
      try {
        const blocked = await this.guardFetchUrl(apiUrl, "opsgenie");
        if (blocked) return { success: false, channelId: "", channelType: "opsgenie", error: blocked };
        const response = await fetch(
          `${apiUrl}/${notification.fingerprint}/close?identifierType=alias`,
          {
            method: "POST",
            redirect: "manual", // SSRF: do not follow redirects to internal hosts
            headers: {
              "Content-Type": "application/json",
              Authorization: `GenieKey ${config.opsgenie.apiKey}`,
            },
            body: JSON.stringify({
              source: this.appName,
              note: "Alert automatically resolved",
            }),
          },
        );

        if (!response.ok && response.status !== 404) {
          const errorText = await response.text();
          return {
            success: false,
            channelId: "",
            channelType: "opsgenie",
            error: `OpsGenie API error: ${response.status} - ${errorText}`,
          };
        }

        return { success: true, channelId: "", channelType: "opsgenie" };
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        return {
          success: false,
          channelId: "",
          channelType: "opsgenie",
          error: errorMessage,
        };
      }
    }
  }

  /**
   * Substitute template placeholders in body template.
   * Supports both {{variable}} (webhook body) and {variable} (subject line) syntax.
   */
  private substituteTemplatePlaceholders(
    template: string,
    notification: AlertNotification,
  ): string {
    const replacements: [RegExp, string][] = [
      [/\{?\{alertName\}?\}/g, notification.alertRuleName],
      [/\{?\{alertRuleName\}?\}/g, notification.alertRuleName],
      [/\{?\{title\}?\}/g, notification.title],
      [/\{?\{severity\}?\}/g, notification.severity],
      [/\{?\{status\}?\}/g, notification.status],
      [/\{?\{message\}?\}/g, notification.description],
      [/\{?\{description\}?\}/g, notification.description],
      [/\{?\{currentValue\}?\}/g, notification.currentValue.toString()],
      [/\{?\{value\}?\}/g, notification.currentValue.toString()],
      [/\{?\{threshold\}?\}/g, notification.threshold.toString()],
      [/\{?\{timestamp\}?\}/g, notification.startsAt.toISOString()],
      [/\{?\{startsAt\}?\}/g, notification.startsAt.toISOString()],
      [/\{?\{endsAt\}?\}/g, notification.endsAt?.toISOString() || ""],
      [/\{?\{fingerprint\}?\}/g, notification.fingerprint],
      [/\{?\{alertInstanceId\}?\}/g, notification.alertInstanceId],
      [/\{?\{alertRuleId\}?\}/g, notification.alertRuleId],
      [/\{?\{service\}?\}/g, notification.labels?.service || notification.alertRuleName],
    ];

    return replacements.reduce(
      (result, [pattern, value]) => result.replace(pattern, value),
      template,
    );
  }

  private getSeverityColor(severity: string): string {
    switch (severity.toLowerCase()) {
      case "critical":
        return "#E53E3E"; // Red
      case "warning":
        return "#DD6B20"; // Orange
      case "info":
        return "#3182CE"; // Blue
      default:
        return "#718096"; // Gray
    }
  }

  private getSeverityColorDecimal(severity: string): number {
    switch (severity.toLowerCase()) {
      case "critical":
        return 0xe53e3e; // Red
      case "warning":
        return 0xdd6b20; // Orange
      case "info":
        return 0x3182ce; // Blue
      default:
        return 0x718096; // Gray
    }
  }

  private mapToPagerDutySeverity(
    severity: string,
  ): "critical" | "error" | "warning" | "info" {
    switch (severity.toLowerCase()) {
      case "critical":
        return "critical";
      case "warning":
        return "warning";
      case "info":
        return "info";
      default:
        return "error";
    }
  }

  private mapToOpsGeniePriority(
    severity: string,
  ): "P1" | "P2" | "P3" | "P4" | "P5" {
    switch (severity.toLowerCase()) {
      case "critical":
        return "P1";
      case "warning":
        return "P3";
      case "info":
        return "P5";
      default:
        return "P3";
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Report notification dispatch
  // ─────────────────────────────────────────────────────────────────────────

  // ── ServiceNow (ITSM) ────────────────────────────────────────────────────

  /**
   * Map alert severity to ServiceNow urgency/impact (1=High, 2=Medium,
   * 3=Low). Channel-configured impact wins for the impact field.
   */
  private mapToServiceNowSeverity(
    severity: string,
    channelImpact?: "1" | "2" | "3",
  ): { urgency: "1" | "2" | "3"; impact: "1" | "2" | "3" } {
    switch (severity) {
      case "critical":
        return { urgency: "1", impact: channelImpact ?? "1" };
      case "high":
      case "warning":
        return { urgency: "2", impact: channelImpact ?? "2" };
      default:
        return { urgency: "3", impact: channelImpact ?? "3" };
    }
  }

  private async sendServiceNow(
    config: NotificationChannelConfig,
    notification: AlertNotification,
  ): Promise<SendNotificationResult> {
    const fail = (error: string): SendNotificationResult => ({
      success: false,
      channelId: "",
      channelType: "servicenow",
      error,
    });

    const cfg = config.servicenow;
    if (!cfg?.instanceUrl || !cfg.username || !cfg.password) {
      return fail("ServiceNow instanceUrl, username and password are required");
    }
    const base = cfg.instanceUrl.replace(/\/+$/, "");
    const table = cfg.tableName || "incident";
    // Prevent path traversal / arbitrary-endpoint access via a crafted table
    // name (e.g. "incident/../../now/ui/login"). ServiceNow table names are
    // simple identifiers; reject anything outside the allowlisted shape before
    // it is embedded into the REST API URL path.
    if (!/^[a-z][a-z0-9_]{0,79}$/i.test(table)) {
      return fail(`Invalid ServiceNow tableName: ${table}`);
    }
    const auth = Buffer.from(`${cfg.username}:${cfg.password}`).toString("base64");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Basic ${auth}`,
    };

    try {
      if (notification.status === "firing") {
        const { urgency, impact } = this.mapToServiceNowSeverity(
          notification.severity,
          cfg.impact,
        );
        const payload: Record<string, unknown> = {
          short_description: `[${notification.severity.toUpperCase()}] ${notification.title}`.slice(0, 250),
          description: this.buildServiceNowDescription(notification),
          urgency,
          impact,
          correlation_id: notification.fingerprint,
          correlation_display: `${this.appName} Alert`,
          comments: `Alert rule: ${notification.alertRuleName}\nCurrent value: ${notification.currentValue} (threshold ${notification.threshold})`,
        };
        if (cfg.assignmentGroup) payload.assignment_group = cfg.assignmentGroup;
        if (cfg.callerId) payload.caller_id = cfg.callerId;

        const blocked = await this.guardFetchUrl(`${base}/api/now/table/${table}`, "servicenow");
        if (blocked) return fail(blocked);

        const response = await fetch(
          `${base}/api/now/table/${table}?sysparm_display_value=true`,
          {
            method: "POST",
            redirect: "manual", // SSRF: do not follow redirects to internal hosts
            headers,
            body: JSON.stringify(payload),
          },
        );
        if (!response.ok) {
          const errorText = await response.text();
          return fail(`ServiceNow API error: ${response.status} - ${errorText}`);
        }
        const body = (await response.json()) as {
          result?: { sys_id?: string; number?: string };
        };
        this.logger.log(
          `[SERVICENOW] Incident ${body.result?.number ?? "?"} created (sys_id=${body.result?.sys_id ?? "?"}) for fingerprint ${notification.fingerprint}`,
        );
        return { success: true, channelId: "", channelType: "servicenow" };
      }

      // resolved → find the open incident by correlation_id and close it
      const query = encodeURIComponent(
        `correlation_id=${notification.fingerprint}^stateNOT IN6,7,8`,
      );
      const blocked = await this.guardFetchUrl(`${base}/api/now/table/${table}`, "servicenow");
      if (blocked) return fail(blocked);
      const search = await fetch(
        `${base}/api/now/table/${table}?sysparm_query=${query}&sysparm_fields=sys_id,number&sysparm_limit=1`,
        { method: "GET", redirect: "manual", headers },
      );
      if (!search.ok) {
        const errorText = await search.text();
        return fail(`ServiceNow search error: ${search.status} - ${errorText}`);
      }
      const found = (await search.json()) as {
        result?: Array<{ sys_id: string; number: string }>;
      };
      const incident = found.result?.[0];
      if (!incident) {
        this.logger.warn(
          `[SERVICENOW] No open incident for fingerprint ${notification.fingerprint} — nothing to resolve`,
        );
        return { success: true, channelId: "", channelType: "servicenow" };
      }
      // sys_id comes from an external API response; validate its format
      // (32-char hex) before embedding it in the URL path (defence-in-depth).
      if (!/^[0-9a-f]{32}$/i.test(incident.sys_id)) {
        return fail(`Invalid ServiceNow sys_id in search response`);
      }
      const close = await fetch(
        `${base}/api/now/table/${table}/${incident.sys_id}`,
        {
          method: "PATCH",
          redirect: "manual", // SSRF: do not follow redirects to internal hosts
          headers,
          body: JSON.stringify({
            state: "6",
            close_notes: `Resolved by ${this.appName}: alert ${notification.title} recovered at ${new Date().toISOString()}`,
            close_code: "No Incident / Auto-closed",
          }),
        },
      );
      if (!close.ok) {
        const errorText = await close.text();
        return fail(`ServiceNow resolve error: ${close.status} - ${errorText}`);
      }
      this.logger.log(
        `[SERVICENOW] Incident ${incident.number} resolved for fingerprint ${notification.fingerprint}`,
      );
      return { success: true, channelId: "", channelType: "servicenow" };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return fail(errorMessage);
    }
  }

  private buildServiceNowDescription(notification: AlertNotification): string {
    const lines = [
      notification.description,
      "",
      `Rule: ${notification.alertRuleName}`,
      `Severity: ${notification.severity.toUpperCase()}`,
      `Value: ${notification.currentValue} (threshold: ${notification.threshold})`,
      `Started: ${notification.startsAt.toISOString()}`,
    ];
    if (notification.policy?.runbookUrl) {
      lines.push(`Runbook: ${notification.policy.runbookUrl}`);
    }
    if (notification.snapshotUrl) {
      lines.push(`Snapshot: ${notification.snapshotUrl}`);
    }
    if (notification.impactedResources?.length) {
      lines.push(`Impacted: ${notification.impactedResources.join(", ")}`);
    }
    return lines.join("\n");
  }

  // ── JIRA / Jira Service Management (ITSM) ────────────────────────────────

  /** Map alert severity to a JIRA priority id (Atlassian default scheme). */
  private mapToJiraPriorityId(severity: string): { id: string; name: string } {
    switch (severity) {
      case "critical":
        return { id: "1", name: "Highest" };
      case "high":
      case "warning":
        return { id: "2", name: "High" };
      case "info":
        return { id: "4", name: "Low" };
      default:
        return { id: "3", name: "Medium" };
    }
  }

  /** Minimal Atlassian Document Format paragraph doc for the description. */
  private buildJiraAdfDescription(notification: AlertNotification): unknown {
    const paragraph = (text: string) => ({
      type: "paragraph",
      content: [{ type: "text", text }],
    });
    const content = [
      paragraph(notification.description),
      paragraph(`Rule: ${notification.alertRuleName}`),
      paragraph(
        `Severity: ${notification.severity.toUpperCase()} · Value: ${notification.currentValue} (threshold: ${notification.threshold})`,
      ),
      paragraph(`Started: ${notification.startsAt.toISOString()}`),
    ];
    if (notification.policy?.runbookUrl) {
      content.push(paragraph(`Runbook: ${notification.policy.runbookUrl}`));
    }
    if (notification.snapshotUrl) {
      content.push(paragraph(`Snapshot: ${notification.snapshotUrl}`));
    }
    if (notification.impactedResources?.length) {
      content.push(paragraph(`Impacted: ${notification.impactedResources.join(", ")}`));
    }
    return { type: "doc", version: 1, content };
  }

  private async sendJira(
    config: NotificationChannelConfig,
    notification: AlertNotification,
  ): Promise<SendNotificationResult> {
    const fail = (error: string): SendNotificationResult => ({
      success: false,
      channelId: "",
      channelType: "jira",
      error,
    });

    const cfg = config.jira;
    if (!cfg?.baseUrl || !cfg.email || !cfg.apiToken || !cfg.projectKey) {
      return fail("JIRA baseUrl, email, apiToken and projectKey are required");
    }
    const base = cfg.baseUrl.replace(/\/+$/, "");
    const auth = Buffer.from(`${cfg.email}:${cfg.apiToken}`).toString("base64");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Basic ${auth}`,
    };
    // Deterministic label links a firing issue with its resolution event.
    const dedupLabel = `tfo-alert-${notification.fingerprint}`.slice(0, 255);

    try {
      if (notification.status === "firing") {
        const labels = [
          "telemetryflow",
          `tfo-severity-${notification.severity}`,
          dedupLabel,
          ...(cfg.labels ?? []),
        ];
        const priority = this.mapToJiraPriorityId(notification.severity);
        const blocked = await this.guardFetchUrl(`${base}/rest/api/3/issue`, "jira");
        if (blocked) return fail(blocked);
        const response = await fetch(`${base}/rest/api/3/issue`, {
          method: "POST",
          redirect: "manual", // SSRF: do not follow redirects to internal hosts
          headers,
          body: JSON.stringify({
            fields: {
              project: { key: cfg.projectKey },
              issuetype: { name: cfg.issueType || "Task" },
              summary: `[${notification.severity.toUpperCase()}] ${notification.title}`.slice(0, 255),
              description: this.buildJiraAdfDescription(notification),
              priority: { id: priority.id },
              labels,
            },
          }),
        });
        if (!response.ok) {
          const errorText = await response.text();
          return fail(`JIRA API error: ${response.status} - ${errorText}`);
        }
        const body = (await response.json()) as { key?: string; id?: string };
        this.logger.log(
          `[JIRA] Issue ${body.key ?? "?"} created for fingerprint ${notification.fingerprint}`,
        );
        return { success: true, channelId: "", channelType: "jira" };
      }

      // resolved → find the open issue by dedup label, transition it closed
      const jql = encodeURIComponent(
        `labels = "${dedupLabel}" AND resolution = Unresolved`,
      );
      const blocked = await this.guardFetchUrl(`${base}/rest/api/3/search`, "jira");
      if (blocked) return fail(blocked);
      const search = await fetch(`${base}/rest/api/3/search`, {
        method: "POST",
        redirect: "manual", // SSRF: do not follow redirects to internal hosts
        headers,
        body: JSON.stringify({ jql: `labels = "${dedupLabel}" AND resolution = Unresolved`, maxResults: 1, fields: ["key", "status"] }),
      });
      void jql;
      if (!search.ok) {
        const errorText = await search.text();
        return fail(`JIRA search error: ${search.status} - ${errorText}`);
      }
      const found = (await search.json()) as {
        issues?: Array<{ key: string }>;
      };
      const issue = found.issues?.[0];
      if (!issue) {
        this.logger.warn(
          `[JIRA] No open issue for fingerprint ${notification.fingerprint} — nothing to resolve`,
        );
        return { success: true, channelId: "", channelType: "jira" };
      }
      const wanted = cfg.resolveTransition || "Done";
      const transitions = await fetch(
        `${base}/rest/api/3/issue/${issue.key}/transitions`,
        { method: "GET", redirect: "manual", headers },
      );
      if (!transitions.ok) {
        return fail(`JIRA transitions error: ${transitions.status}`);
      }
      const trBody = (await transitions.json()) as {
        transitions?: Array<{ id: string; name: string }>;
      };
      const target =
        trBody.transitions?.find((tr) => tr.name.toLowerCase() === wanted.toLowerCase()) ??
        trBody.transitions?.find((tr) =>
          ["done", "closed", "complete"].includes(tr.name.toLowerCase()),
        );
      if (!target) {
        return fail(`JIRA issue ${issue.key}: no '${wanted}' transition available`);
      }
      const transition = await fetch(
        `${base}/rest/api/3/issue/${issue.key}/transitions`,
        {
          method: "POST",
          redirect: "manual", // SSRF: do not follow redirects to internal hosts
          headers,
          body: JSON.stringify({ transition: { id: target.id } }),
        },
      );
      if (!transition.ok) {
        const errorText = await transition.text();
        return fail(`JIRA transition error: ${transition.status} - ${errorText}`);
      }
      this.logger.log(
        `[JIRA] Issue ${issue.key} transitioned to '${target.name}' for fingerprint ${notification.fingerprint}`,
      );
      return { success: true, channelId: "", channelType: "jira" };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return fail(errorMessage);
    }
  }

  async sendReport(
    channelType: string,
    config: NotificationChannelConfig,
    report: import("./INotificationSender").ReportNotification,
  ): Promise<SendNotificationResult> {
    try {
      switch (channelType) {
        case "email":
          return this.sendReportEmail(config, report);
        case "slack":
          return this.sendReportSlack(config, report);
        case "discord":
          return this.sendReportDiscord(config, report);
        case "msteams":
        case "teams":
          return this.sendReportMSTeams(config, report);
        case "telegram":
          return this.sendReportTelegram(config, report);
        case "webhook":
          return this.sendReportWebhook(config, report);
        default:
          // pagerduty / opsgenie: not meaningful for scheduled reports
          return {
            success: false,
            channelId: "",
            channelType,
            error: `Channel type '${channelType}' is not supported for report notifications`,
          };
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Unknown error";
      this.logger.error(`Failed to send report via ${channelType}: ${msg}`);
      return { success: false, channelId: "", channelType, error: msg };
    }
  }

  async sendReportToMultipleChannels(
    channels: Array<{
      type: string;
      config: NotificationChannelConfig;
      id: string;
    }>,
    report: import("./INotificationSender").ReportNotification,
  ): Promise<SendNotificationResult[]> {
    const settled = await Promise.allSettled(
      channels.map(async (ch) => {
        const result = await this.sendReport(ch.type, ch.config, report);
        return { ...result, channelId: ch.id };
      }),
    );
    return settled.map((r) =>
      r.status === "fulfilled"
        ? r.value
        : { success: false, channelId: "", channelType: "unknown", error: r.reason?.message || "Failed" },
    );
  }

  // ── Email ─────────────────────────────────────────────────────────────────
  private async sendReportEmail(
    config: NotificationChannelConfig,
    report: import("./INotificationSender").ReportNotification,
  ): Promise<SendNotificationResult> {
    const recipients = config.email?.recipients;
    if (!recipients || recipients.length === 0) {
      return { success: false, channelId: "", channelType: "email", error: "No recipients configured" };
    }

    if (!this.emailService) {
      return { success: false, channelId: "", channelType: "email", error: "EmailService not available" };
    }

    try {
      for (const recipient of recipients) {
        const emailMatch = recipient.match(/<(.+)>/) || [null, recipient];
        const email = emailMatch[1] ?? recipient;
        const nameMatch = recipient.match(/^([^<]+)</);
        const fullName = nameMatch ? nameMatch[1].trim() : "";
        const [firstName = "User", lastName = ""] = fullName.split(" ");

        if (report.schedule === "weekly") {
          await this.emailService.sendWeeklyReportEmail(email, firstName, lastName, {
            reportId: report.executionId,
            periodRange: report.periodRange,
            weeklyBars: [],
            comparisonMetrics: (report.sections[0]?.metrics || []).slice(0, 4).map((m) => ({
              label: m.label,
              thisWeek: `${m.value}${m.unit}`,
              // Previous-period data is not available in the channel-dispatch DTO;
              // degrade to "—" rather than fabricate a comparison value.
              lastWeek: "—",
              changePercent: "0%",
              changeDirection: "flat" as const,
              isPositiveChange: m.status === "good",
            })),
            incidentTimeline: [],
            performanceSummary: [],
          });
        } else if (report.schedule === "monthly") {
          const uptimeMetric = report.sections.flatMap((s) => s.metrics).find((m) => m.label.toLowerCase().includes("uptime"));
          await this.emailService.sendMonthlyReportEmail(email, firstName, lastName, {
            reportId: report.executionId,
            periodRange: report.periodRange,
            uptimePercentage: uptimeMetric?.value ?? 99.5,
            slaTarget: 99.9,
            weeklyTrend: [],
            monthlyComparison: report.sections.flatMap((s) => s.metrics).slice(0, 6).map((m) => ({
              metric: m.label,
              currentMonth: `${m.value}${m.unit}`,
              // Previous-period data is not available in the channel-dispatch DTO;
              // degrade to "—" rather than fabricate a comparison value.
              previousMonth: "—",
              changePercent: "0%",
              changeDirection: "flat" as const,
              isPositiveChange: m.status === "good",
            })),
            topIncidents: [],
          });
        } else {
          // daily / on_demand
          const allMetrics = report.sections.flatMap((s) => s.metrics);
          const uptimePct = allMetrics.find((m) => m.label.toLowerCase().includes("uptime"))?.value ?? 99.5;
          await this.emailService.sendDailyReportEmail(email, firstName, lastName, {
            reportId: report.executionId,
            periodRange: report.periodRange,
            uptimePercentage: uptimePct,
            monitorsUp: 0,
            monitorsDown: 0,
            monitorsDegraded: 0,
            monitorsTotal: 0,
            metrics: allMetrics.slice(0, 8).map((m) => ({
              label: m.label,
              value: `${m.value}${m.unit}`,
              changePercent: "0%",
              changeDirection: "flat" as const,
            })),
            responseTimeDistribution: [],
            topAlerts: [],
          });
        }
      }
      return { success: true, channelId: "", channelType: "email" };
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Unknown error";
      return { success: false, channelId: "", channelType: "email", error: msg };
    }
  }

  // ── Slack ─────────────────────────────────────────────────────────────────
  private async sendReportSlack(
    config: NotificationChannelConfig,
    report: import("./INotificationSender").ReportNotification,
  ): Promise<SendNotificationResult> {
    const slackConfig = config.slack;
    if (!slackConfig?.webhookUrl) {
      return { success: false, channelId: "", channelType: "slack", error: "Slack webhookUrl not configured" };
    }

    const statusEmoji = report.summary?.overallStatus === "critical" ? "🔴" : report.summary?.overallStatus === "warning" ? "🟡" : "🟢";
    const scheduleLabel = { daily: "Daily", weekly: "Weekly", monthly: "Monthly", on_demand: "On-Demand" }[report.schedule] || report.schedule;

    const topMetrics = report.sections.flatMap((s) => s.metrics).slice(0, 6);
    const metricsText = topMetrics.map((m) => `• *${m.label}:* ${m.value}${m.unit}`).join("\n") || "_No metrics available_";

    const payload = {
      username: slackConfig.username || this.appName,
      icon_emoji: slackConfig.iconEmoji || ":bar_chart:",
      channel: slackConfig.channel,
      blocks: [
        {
          type: "header",
          text: { type: "plain_text", text: `${statusEmoji} ${scheduleLabel} Report — ${report.reportName}` },
        },
        {
          type: "section",
          fields: [
            { type: "mrkdwn", text: `*Period:*\n${report.periodRange}` },
            { type: "mrkdwn", text: `*Status:*\n${report.status === "completed" ? "✅ Completed" : "❌ Failed"}` },
          ],
        },
        { type: "section", text: { type: "mrkdwn", text: metricsText } },
        {
          type: "actions",
          elements: [
            { type: "button", text: { type: "plain_text", text: "View Full Report" }, url: report.reportUrl },
          ],
        },
      ],
    };

    try {
      const blocked = await this.guardFetchUrl(slackConfig.webhookUrl, "slack");
      if (blocked) {
        return { success: false, channelId: "", channelType: "slack", error: blocked };
      }
      const response = await fetch(slackConfig.webhookUrl, {
        method: "POST",
        redirect: "manual", // SSRF: do not follow redirects to internal hosts
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        return { success: false, channelId: "", channelType: "slack", error: `Slack returned ${response.status}` };
      }
      return { success: true, channelId: "", channelType: "slack" };
    } catch (e) {
      return { success: false, channelId: "", channelType: "slack", error: e instanceof Error ? e.message : "Unknown error" };
    }
  }

  // ── Discord ───────────────────────────────────────────────────────────────
  private async sendReportDiscord(
    config: NotificationChannelConfig,
    report: import("./INotificationSender").ReportNotification,
  ): Promise<SendNotificationResult> {
    const discordConfig = config.discord;
    if (!discordConfig?.webhookUrl) {
      return { success: false, channelId: "", channelType: "discord", error: "Discord webhookUrl not configured" };
    }

    const color = report.summary?.overallStatus === "critical" ? 0xef4444 : report.summary?.overallStatus === "warning" ? 0xf59e0b : 0x22c55e;
    const topMetrics = report.sections.flatMap((s) => s.metrics).slice(0, 6);

    const payload = {
      username: discordConfig.username || this.appName,
      avatar_url: discordConfig.avatarUrl,
      embeds: [
        {
          title: `📊 ${report.reportName}`,
          description: `**Period:** ${report.periodRange}\n**Status:** ${report.status}`,
          color,
          fields: topMetrics.map((m) => ({
            name: m.label,
            value: `${m.value}${m.unit}`,
            inline: true,
          })),
          footer: { text: `${this.appName} • ${new Date().toLocaleDateString()}` },
          url: report.reportUrl,
        },
      ],
    };

    try {
      const blocked = await this.guardFetchUrl(discordConfig.webhookUrl, "discord");
      if (blocked) {
        return { success: false, channelId: "", channelType: "discord", error: blocked };
      }
      const response = await fetch(discordConfig.webhookUrl, {
        method: "POST",
        redirect: "manual", // SSRF: do not follow redirects to internal hosts
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        return { success: false, channelId: "", channelType: "discord", error: `Discord returned ${response.status}` };
      }
      return { success: true, channelId: "", channelType: "discord" };
    } catch (e) {
      return { success: false, channelId: "", channelType: "discord", error: e instanceof Error ? e.message : "Unknown" };
    }
  }

  // ── MS Teams ──────────────────────────────────────────────────────────────
  private async sendReportMSTeams(
    config: NotificationChannelConfig,
    report: import("./INotificationSender").ReportNotification,
  ): Promise<SendNotificationResult> {
    const teamsConfig = config.msteams || config.teams;
    if (!teamsConfig?.webhookUrl) {
      return { success: false, channelId: "", channelType: "msteams", error: "Teams webhookUrl not configured" };
    }

    const statusColor = report.summary?.overallStatus === "critical" ? "FF0000" : report.summary?.overallStatus === "warning" ? "FFA500" : "00CC00";
    const topMetrics = report.sections.flatMap((s) => s.metrics).slice(0, 6);

    const payload = {
      "@type": "MessageCard",
      "@context": "https://schema.org/extensions",
      themeColor: statusColor,
      summary: `${report.reportName} — ${report.periodRange}`,
      sections: [
        {
          activityTitle: `📊 ${report.reportName}`,
          activitySubtitle: `${report.periodRange} | ${report.status}`,
          facts: topMetrics.map((m) => ({ name: m.label, value: `${m.value}${m.unit}` })),
          markdown: true,
        },
      ],
      potentialAction: [
        {
          "@type": "OpenUri",
          name: "View Full Report",
          targets: [{ os: "default", uri: report.reportUrl }],
        },
      ],
    };

    try {
      const blocked = await this.guardFetchUrl(teamsConfig.webhookUrl, "msteams");
      if (blocked) {
        return { success: false, channelId: "", channelType: "msteams", error: blocked };
      }
      const response = await fetch(teamsConfig.webhookUrl, {
        method: "POST",
        redirect: "manual", // SSRF: do not follow redirects to internal hosts
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        return { success: false, channelId: "", channelType: "msteams", error: `Teams returned ${response.status}` };
      }
      return { success: true, channelId: "", channelType: "msteams" };
    } catch (e) {
      return { success: false, channelId: "", channelType: "msteams", error: e instanceof Error ? e.message : "Unknown" };
    }
  }

  // ── Telegram ──────────────────────────────────────────────────────────────
  private async sendReportTelegram(
    config: NotificationChannelConfig,
    report: import("./INotificationSender").ReportNotification,
  ): Promise<SendNotificationResult> {
    const tgConfig = config.telegram;
    if (!tgConfig?.botToken || !tgConfig?.chatId) {
      return { success: false, channelId: "", channelType: "telegram", error: "Telegram botToken/chatId not configured" };
    }

    const statusIcon = report.summary?.overallStatus === "critical" ? "🔴" : report.summary?.overallStatus === "warning" ? "🟡" : "🟢";
    const topMetrics = report.sections.flatMap((s) => s.metrics).slice(0, 6);
    const metricsLine = topMetrics.map((m) => `• ${m.label}: <b>${m.value}${m.unit}</b>`).join("\n");

    const text = [
      `${statusIcon} <b>${report.reportName}</b>`,
      `📅 ${report.periodRange}`,
      ``,
      metricsLine,
      ``,
      `<a href="${report.reportUrl}">View Full Report</a>`,
    ].join("\n");

    try {
      const response = await fetch(
        `https://api.telegram.org/bot${tgConfig.botToken}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: tgConfig.chatId,
            text,
            parse_mode: "HTML",
            disable_web_page_preview: true,
          }),
        },
      );
      const body = (await response.json()) as { ok: boolean; description?: string };
      if (!body.ok) {
        return { success: false, channelId: "", channelType: "telegram", error: body.description || "Telegram error" };
      }
      return { success: true, channelId: "", channelType: "telegram" };
    } catch (e) {
      return { success: false, channelId: "", channelType: "telegram", error: e instanceof Error ? e.message : "Unknown" };
    }
  }

  // ── Generic Webhook ───────────────────────────────────────────────────────
  private async sendReportWebhook(
    config: NotificationChannelConfig,
    report: import("./INotificationSender").ReportNotification,
  ): Promise<SendNotificationResult> {
    const webhookConfig = config.webhook;
    if (!webhookConfig?.url) {
      return { success: false, channelId: "", channelType: "webhook", error: "Webhook URL not configured" };
    }

    const payload = {
      event: "report.completed",
      report: {
        executionId: report.executionId,
        reportDefinitionId: report.reportDefinitionId,
        reportName: report.reportName,
        reportType: report.reportType,
        schedule: report.schedule,
        status: report.status,
        periodStart: report.periodStart.toISOString(),
        periodEnd: report.periodEnd.toISOString(),
        periodRange: report.periodRange,
        executionTimeMs: report.executionTimeMs,
        summary: report.summary,
        reportUrl: report.reportUrl,
      },
      timestamp: new Date().toISOString(),
    };

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...(webhookConfig.headers || {}),
      };
      if (webhookConfig.authType === "bearer" && webhookConfig.authToken) {
        headers["Authorization"] = `Bearer ${webhookConfig.authToken}`;
      } else if (webhookConfig.authType === "apikey" && webhookConfig.apiKey) {
        headers[webhookConfig.apiKey.header] = webhookConfig.apiKey.value;
      }

      const body = JSON.stringify(payload);
      const blocked = await this.guardFetchUrl(webhookConfig.url, "webhook");
      if (blocked) {
        return { success: false, channelId: "", channelType: "webhook", error: blocked };
      }
      const response = await fetch(webhookConfig.url, {
        method: webhookConfig.method || "POST",
        redirect: "manual", // SSRF: do not follow redirects to internal hosts
        headers,
        body,
      });
      if (!response.ok) {
        return { success: false, channelId: "", channelType: "webhook", error: `Webhook returned ${response.status}` };
      }
      return { success: true, channelId: "", channelType: "webhook" };
    } catch (e) {
      return { success: false, channelId: "", channelType: "webhook", error: e instanceof Error ? e.message : "Unknown" };
    }
  }
}
