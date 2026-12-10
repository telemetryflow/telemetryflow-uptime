import { ICommandHandler, CommandHandler } from '@nestjs/cqrs';
import { Injectable, Inject, Logger, NotFoundException, BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { SendNotificationCommand } from '../commands/SendNotification.command';
import { NotificationChannelRepository } from '../../infrastructure/repositories/NotificationChannelRepository';
import { NotificationLogRepository } from '../../infrastructure/repositories/NotificationLogRepository';
import {
  IEmailProvider,
  EMAIL_PROVIDER,
} from '../../infrastructure/providers/IEmailProvider';
import { assertPublicUrl } from '@/shared/ssrf-guard';

export interface SendNotificationResult {
  logId: string;
  status: 'sent' | 'failed';
  channelType: string;
}

@CommandHandler(SendNotificationCommand)
@Injectable()
export class SendNotificationHandler
  implements ICommandHandler<SendNotificationCommand>
{
  private readonly logger = new Logger(SendNotificationHandler.name);

  /** Dedupe window for identical (fingerprint, channel) sends — 5 minutes. */
  private static readonly DEDUP_WINDOW_MS = 5 * 60 * 1000;

  constructor(
    private readonly channelRepository: NotificationChannelRepository,
    private readonly logRepository: NotificationLogRepository,
    @Inject(EMAIL_PROVIDER) private readonly emailProvider: IEmailProvider,
  ) {}

  async execute(
    command: SendNotificationCommand,
  ): Promise<SendNotificationResult> {
    const channel = await this.channelRepository.findById(command.channelId);

    if (!channel || channel.organizationId !== command.organizationId) {
      throw new NotFoundException(
        `Notification channel '${command.channelId}' not found`,
      );
    }

    if (!channel.enabled) {
      throw new BadRequestException(
        `Notification channel '${channel.name}' is disabled`,
      );
    }

    // Idempotency: skip a repeat send of the SAME alert (fingerprint) to the
    // SAME channel within the cooldown window — prevents duplicate notifications
    // when an alert flaps. Returns the prior log so callers see it as delivered.
    if (command.fingerprint) {
      const recent = await this.logRepository.findRecentSentByFingerprint(
        command.organizationId,
        command.fingerprint,
        channel.name,
        SendNotificationHandler.DEDUP_WINDOW_MS,
      );
      if (recent) {
        this.logger.debug(
          `Deduped notification for fingerprint ${command.fingerprint} on '${channel.name}' (recent send ${recent.id})`,
        );
        return { logId: recent.id, status: "sent", channelType: channel.type };
      }
    }

    const logId = uuidv4();
    let status: 'sent' | 'failed' = 'failed';
    let errorMessage: string | null = null;

    try {
      await this.dispatchToChannel(channel.type, channel.config, command);
      status = 'sent';
    } catch (err: unknown) {
      errorMessage = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Failed to send via channel '${channel.name}' (${channel.type}): ${errorMessage}`,
      );
    }

    await this.logRepository.create({
      id: logId,
      organizationId: command.organizationId,
      type: channel.type,
      channel: channel.name,
      fingerprint: command.fingerprint ?? null,
      recipient: this.extractRecipient(channel.type, channel.config),
      subject: command.subject,
      templateName: command.templateName ?? null,
      templateData: command.templateData ?? null,
      status,
      errorMessage,
      retryCount: 0,
      sentAt: status === 'sent' ? new Date() : null,
      deliveredAt: null,
      metadata: command.metadata ?? null,
    });

    return { logId, status, channelType: channel.type };
  }

  /**
   * Fail-safe SSRF pre-dispatch guard. Rather than enumerating which channel
   * types are URL-based (opt-in, where a newly added URL channel could silently
   * skip the guard), this scans the channel config for ANY http(s) URL value and
   * asserts each resolves to a public address BEFORE any outbound fetch. A new
   * channel type that carries a URL in its config is therefore guarded
   * automatically. Blocks internal / link-local / private-range targets (e.g.
   * cloud IMDS 169.254.169.254).
   */
  private async guardConfigUrls(config: Record<string, unknown>): Promise<void> {
    for (const value of Object.values(config)) {
      if (typeof value === 'string' && /^https?:\/\//i.test(value.trim())) {
        await assertPublicUrl(value.trim());
      }
    }
  }

  private async dispatchToChannel(
    type: string,
    config: Record<string, unknown>,
    command: SendNotificationCommand,
  ): Promise<void> {
    // Central, fail-safe SSRF guard: any URL present in the channel config is
    // validated here, before the type-specific dispatch, so no channel type can
    // bypass it by omitting a per-type guard.
    await this.guardConfigUrls(config);

    if (type === 'email') {
      const recipients = Array.isArray(config['recipients'])
        ? (config['recipients'] as string[])
        : [String(config['to'] ?? config['email'] ?? '')];

      await this.emailProvider.send({
        to: recipients,
        subject: command.subject,
        html: command.body,
      });
      return;
    }

    if (['webhook', 'slack', 'teams'].includes(type)) {
      const webhookUrl = config['webhookUrl'];
      if (typeof webhookUrl !== 'string' || !webhookUrl) {
        throw new BadRequestException({
          code: 'NOTIFICATION_MISSING_WEBHOOK_URL',
          message: `Missing webhookUrl in channel config for type '${type}'`,
        });
      }
      // Validate the exact string handed to fetch: the URL parser also accepts
      // forms such as "http:/host" that the config-wide prefix scan skips.
      await assertPublicUrl(webhookUrl);

      const payload =
        type === 'slack'
          ? { text: `*${command.subject}*\n${command.body}` }
          : type === 'teams'
            ? {
                '@type': 'MessageCard',
                '@context': 'http://schema.org/extensions',
                summary: command.subject,
                text: command.body,
              }
            : { subject: command.subject, body: command.body, metadata: command.metadata };

      const response = await fetch(webhookUrl, {
        method: 'POST',
        redirect: 'manual', // a redirect could point back inside the network
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new ServiceUnavailableException({
          code: 'NOTIFICATION_WEBHOOK_FAILED',
          message: `Webhook request failed with status ${response.status}`,
        });
      }
      return;
    }

    if (type === 'pagerduty') {
      const integrationKey = String(config['integrationKey'] ?? '');
      if (!integrationKey) {
        throw new BadRequestException({
          code: 'NOTIFICATION_MISSING_INTEGRATION_KEY',
          message: 'Missing integrationKey in PagerDuty channel config',
        });
      }

      const response = await fetch('https://events.pagerduty.com/v2/enqueue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          routing_key: integrationKey,
          event_action: 'trigger',
          payload: {
            summary: command.subject,
            source: 'TelemetryFlow',
            severity: 'error',
            custom_details: { body: command.body, metadata: command.metadata },
          },
        }),
      });

      if (!response.ok) {
        throw new ServiceUnavailableException({
          code: 'NOTIFICATION_PAGERDUTY_FAILED',
          message: `PagerDuty request failed with status ${response.status}`,
        });
      }
      return;
    }

    throw new BadRequestException(`Unsupported channel type: ${type}`);
  }

  private extractRecipient(type: string, config: Record<string, unknown>): string {
    if (type === 'email') {
      const recipients = config['recipients'];
      if (Array.isArray(recipients) && recipients.length > 0) {
        return String(recipients[0]);
      }
      return String(config['to'] ?? config['email'] ?? 'unknown');
    }
    return String(config['webhookUrl'] ?? config['integrationKey'] ?? type);
  }
}
