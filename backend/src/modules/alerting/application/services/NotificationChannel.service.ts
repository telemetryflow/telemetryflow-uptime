import { maskChannelConfig, restoreMaskedConfig } from "../utils/channel-config-secrets";
import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { v4 as uuidv4 } from "uuid";
import { NotificationChannelEntity } from "../../infrastructure/entities";
import { NotificationLogEntity } from "@/modules/notification/infrastructure/entities/NotificationLog.entity";
import { UrlValidator } from "@/shared/security";
import { assertPublicUrl } from "@/shared/ssrf-guard";
import {
  INotificationSender,
  NOTIFICATION_SENDER,
  AlertNotification,
  ReportNotification,
} from "../../infrastructure/services";

export interface CreateNotificationChannelParams {
  organizationId: string;
  name: string;
  type: string;
  config: Record<string, unknown>;
  description?: string;
  sendResolved?: boolean;
  sendReminder?: boolean;
  reminderInterval?: string;
}

export interface UpdateNotificationChannelParams {
  name?: string;
  description?: string;
  config?: Record<string, unknown>;
  enabled?: boolean;
  sendResolved?: boolean;
  sendReminder?: boolean;
  reminderInterval?: string;
}

@Injectable()
export class NotificationChannelService {
  private readonly logger = new Logger(NotificationChannelService.name);

  /**
   * Window in which an identical (fingerprint, channel) FIRING notification is
   * suppressed as a duplicate — protects against duplicate sends across
   * scheduler restarts / HA replicas and dampens flapping. Default 5 min.
   */
  private static readonly ALERT_DEDUP_WINDOW_MS =
    Number(process.env.ALERT_NOTIFICATION_DEDUP_WINDOW_MS) || 5 * 60 * 1000;

  constructor(
    @InjectRepository(NotificationChannelEntity)
    private readonly channelRepository: Repository<NotificationChannelEntity>,
    @InjectRepository(NotificationLogEntity)
    private readonly notificationLogRepository: Repository<NotificationLogEntity>,
    @Inject(NOTIFICATION_SENDER)
    private readonly notificationSender: INotificationSender,
  ) {}

  /**
   * SSRF guard at write-time: every user-controlled URL in a channel config is
   * screened so an internal/loopback/link-local target is rejected at create/
   * update (HTTP 400) instead of only being caught later by the outbound-send
   * guard. The real channel URLs are nested (config.webhook.url,
   * config.slack.webhookUrl, …) — the legacy top-level `config.webhookUrl`
   * check alone never fired for any channel type. Uses the same assertPublicUrl
   * guard the sender uses so both layers agree (incl. IPv6 `::`).
   */
  private async assertChannelUrlsSafe(
    config?: Record<string, unknown>,
  ): Promise<void> {
    if (!config || typeof config !== "object") return;
    const urls: string[] = [];
    const pushIfString = (v: unknown): void => {
      if (v === undefined || v === null || v === "") return;
      // fetch() would stringify an array or object into a URL we never checked.
      if (typeof v !== "string") {
        throw new BadRequestException("Notification channel URL must be a string");
      }
      urls.push(v);
    };
    const nested = (key: string, field: string): void => {
      const obj = config[key];
      if (obj && typeof obj === "object") {
        pushIfString((obj as Record<string, unknown>)[field]);
      }
    };
    // Legacy top-level + every known nested URL-bearing field.
    pushIfString(config.webhookUrl);
    pushIfString(config.url);
    nested("webhook", "url");
    nested("slack", "webhookUrl");
    nested("discord", "webhookUrl");
    nested("msteams", "webhookUrl");
    nested("teams", "webhookUrl");
    nested("zoom", "webhookUrl");
    for (const url of urls) {
      try {
        await assertPublicUrl(url);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "blocked URL";
        throw new BadRequestException(
          `Notification channel URL is not allowed: ${msg}`,
        );
      }
    }
  }

  async create(
    params: CreateNotificationChannelParams,
  ): Promise<NotificationChannelEntity> {
    await this.assertChannelUrlsSafe(params.config);
    if (params.config?.webhookUrl) {
      await UrlValidator.validateWebhookUrl(params.config.webhookUrl as string);
    }

    // Check for duplicate name
    const existing = await this.channelRepository.findOne({
      where: {
        organizationId: params.organizationId,
        name: params.name,
      },
    });

    if (existing) {
      throw new ConflictException(
        `Notification channel with name "${params.name}" already exists`,
      );
    }

    const channel = this.channelRepository.create({
      organizationId: params.organizationId,
      name: params.name,
      type: params.type,
      config: params.config,
      description: params.description,
      enabled: true,
      sendResolved: params.sendResolved ?? true,
      sendReminder: params.sendReminder ?? false,
      reminderInterval: params.reminderInterval,
    });

    return this.maskChannel(await this.channelRepository.save(channel));
  }

  async findById(
    id: string,
    organizationId: string,
  ): Promise<NotificationChannelEntity> {
    return this.maskChannel(await this.findOwned(id, organizationId));
  }

  /** Unmasked, org-scoped entity. Internal use only: never return it. */
  private async findOwned(
    id: string,
    organizationId: string,
  ): Promise<NotificationChannelEntity> {
    const channel = await this.channelRepository.findOne({
      where: { id, organizationId },
    });

    if (!channel) {
      throw new NotFoundException(`Notification channel not found: ${id}`);
    }

    return channel;
  }

  /** Masked copy for responses; the entity itself stays intact. */
  private maskChannel(channel: NotificationChannelEntity): NotificationChannelEntity {
    return {
      ...channel,
      config: maskChannelConfig(channel.config ?? {}),
    } as NotificationChannelEntity;
  }

  async findByOrganization(
    organizationId: string,
    options?: { enabled?: boolean; type?: string },
  ): Promise<NotificationChannelEntity[]> {
    const query = this.channelRepository
      .createQueryBuilder("channel")
      .where("channel.organization_id = :organizationId", { organizationId });

    if (options?.enabled !== undefined) {
      query.andWhere("channel.enabled = :enabled", {
        enabled: options.enabled,
      });
    }

    if (options?.type) {
      query.andWhere("channel.type = :type", { type: options.type });
    }

    const channels = await query.orderBy("channel.name", "ASC").getMany();
    return channels.map((ch) => this.maskChannel(ch));
  }

  async update(
    id: string,
    organizationId: string,
    params: UpdateNotificationChannelParams,
  ): Promise<NotificationChannelEntity> {
    const channel = await this.findOwned(id, organizationId);
    if (params.config) {
      params = {
        ...params,
        config: restoreMaskedConfig(params.config, channel.config ?? {}),
      };
    }

    await this.assertChannelUrlsSafe(params.config);
    if (params.config?.webhookUrl) {
      await UrlValidator.validateWebhookUrl(params.config.webhookUrl as string);
    }

    if (params.name && params.name !== channel.name) {
      const existing = await this.channelRepository.findOne({
        where: {
          organizationId,
          name: params.name,
        },
      });

      if (existing) {
        throw new ConflictException(
          `Notification channel with name "${params.name}" already exists`,
        );
      }
    }

    Object.assign(channel, {
      ...params,
      updatedAt: new Date(),
    });

    return this.maskChannel(await this.channelRepository.save(channel));
  }

  async delete(id: string, organizationId: string): Promise<void> {
    const channel = await this.findOwned(id, organizationId);
    await this.channelRepository.remove(channel);
  }

  async enable(
    id: string,
    organizationId: string,
  ): Promise<NotificationChannelEntity> {
    return this.update(id, organizationId, { enabled: true });
  }

  async disable(
    id: string,
    organizationId: string,
  ): Promise<NotificationChannelEntity> {
    return this.update(id, organizationId, { enabled: false });
  }

  async testChannel(
    id: string,
    organizationId: string,
  ): Promise<{ success: boolean; error?: string }> {
    const channel = await this.findOwned(id, organizationId);

    const testNotification: AlertNotification = {
      alertInstanceId: "test-alert-id",
      alertRuleId: "test-rule-id",
      alertRuleName: "Test Alert Rule",
      severity: "info",
      status: "firing",
      title: "Test Alert - Notification Channel Test",
      description:
        "This is a test notification to verify your notification channel configuration.",
      currentValue: 100,
      threshold: 80,
      labels: { test: "true" },
      annotations: { message: "This is a test notification" },
      startsAt: new Date(),
      organizationId,
      fingerprint: "test-fingerprint",
    };

    const result = await this.notificationSender.send(
      channel.type,
      { [channel.type]: channel.config },
      testNotification,
    );

    // Update last used and error info
    await this.channelRepository.update(id, {
      lastUsedAt: new Date(),
      lastError: result.success ? null : result.error,
      errorCount: result.success ? 0 : (channel.errorCount || 0) + 1,
    });

    return {
      success: result.success,
      error: result.error,
    };
  }

  async getDefaults(organizationId: string): Promise<NotificationChannelEntity[]> {
    const channels = await this.channelRepository.find({
      where: { organizationId, isDefault: true },
      order: { name: "ASC" },
    });
    return channels.map((ch) => this.maskChannel(ch));
  }

  async setDefaults(organizationId: string, channelIds: string[]): Promise<void> {
    // Clear all existing defaults for this org
    await this.channelRepository.update(
      { organizationId },
      { isDefault: false },
    );

    // Set the new defaults
    if (channelIds.length > 0) {
      await this.channelRepository
        .createQueryBuilder()
        .update()
        .set({ isDefault: true })
        .where("organization_id = :organizationId", { organizationId })
        .andWhere("id IN (:...ids)", { ids: channelIds })
        .execute();
    }
  }

  async getChannelsByGroup(
    groupId: string,
    organizationId: string,
  ): Promise<NotificationChannelEntity[]> {
    if (!organizationId) return [];
    // Legacy method: In the current design, groupId is actually a channel ID
    // Return the channel if it exists and is enabled
    try {
      const channel = await this.channelRepository.findOne({
        where: { id: groupId, organizationId, enabled: true },
      });
      return channel ? [channel] : [];
    } catch (error) {
      this.logger.warn(`Failed to fetch channel ${groupId}: ${error instanceof Error ? error.message : String(error)}`);
      return [];
    }
  }

  async sendAlertNotification(
    notification: AlertNotification,
    channelIds: string[],
  ): Promise<Array<{ channelId: string; success: boolean; error?: string }>> {
    if (channelIds.length === 0 || !notification.organizationId) {
      return [];
    }

    const channels = await this.channelRepository
      .createQueryBuilder("channel")
      .where("channel.id IN (:...ids)", { ids: channelIds })
      .andWhere("channel.organization_id = :organizationId", {
        organizationId: notification.organizationId,
      })
      .andWhere("channel.enabled = :enabled", { enabled: true })
      .getMany();

    if (channels.length === 0) {
      this.logger.warn(
        `No enabled notification channels found for IDs: ${channelIds.join(", ")}`,
      );
      return [];
    }

    // Durable idempotency (fail-open): for FIRING alerts, skip channels that
    // already received this fingerprint within the dedup window — prevents
    // duplicate sends across scheduler restarts / HA replicas and dampens
    // flapping. Resolve notifications are guarded by the rule state machine and
    // are not deduped here. A dedupe-check failure never blocks a real send.
    const isFiring = notification.status === "firing" && !!notification.fingerprint;
    const dedupedResults: Array<{
      channelId: string;
      success: boolean;
      error?: string;
    }> = [];
    let channelsToProcess = channels;

    if (isFiring) {
      const kept: NotificationChannelEntity[] = [];
      for (const ch of channels) {
        try {
          const recent = await this.findRecentSentLog(
            notification.organizationId,
            notification.fingerprint,
            ch.name,
          );
          if (recent) {
            this.logger.debug(
              `Deduped alert ${notification.fingerprint} on '${ch.name}' (recent send ${recent.id})`,
            );
            dedupedResults.push({ channelId: ch.id, success: true });
            continue;
          }
        } catch (err: unknown) {
          this.logger.warn(
            `Dedup check failed for '${ch.name}', sending anyway: ${
              err instanceof Error ? err.message : String(err)
            }`,
          );
        }
        kept.push(ch);
      }
      channelsToProcess = kept;
    }

    if (channelsToProcess.length === 0) {
      return dedupedResults;
    }

    const channelsToSend = channelsToProcess.map((ch) => ({
      type: ch.type,
      config: { [ch.type]: ch.config },
      id: ch.id,
    }));

    const results = await this.notificationSender.sendToMultipleChannels(
      channelsToSend,
      notification,
    );

    // Update channel stats + record a durable log for firing sends (feeds dedupe).
    for (const result of results) {
      const channel = channelsToProcess.find((c) => c.id === result.channelId);
      if (!channel) {
        continue;
      }
      await this.channelRepository.update(channel.id, {
        lastUsedAt: new Date(),
        lastError: result.success ? null : result.error,
        errorCount: result.success ? 0 : (channel.errorCount || 0) + 1,
      });
      if (isFiring) {
        try {
          await this.recordAlertNotificationLog(
            notification,
            channel,
            result.success,
            result.error,
          );
        } catch (err: unknown) {
          this.logger.warn(
            `Failed to record notification log for '${channel.name}': ${
              err instanceof Error ? err.message : String(err)
            }`,
          );
        }
      }
    }

    return [
      ...dedupedResults,
      ...results.map((r) => ({
        channelId: r.channelId,
        success: r.success,
        error: r.error,
      })),
    ];
  }

  /** Most recent SENT log for this (org, fingerprint, channel) within the window. */
  private async findRecentSentLog(
    organizationId: string,
    fingerprint: string,
    channelName: string,
  ): Promise<NotificationLogEntity | null> {
    const since = new Date(
      Date.now() - NotificationChannelService.ALERT_DEDUP_WINDOW_MS,
    );
    return this.notificationLogRepository
      .createQueryBuilder("log")
      .where("log.organization_id = :organizationId", { organizationId })
      .andWhere("log.fingerprint = :fingerprint", { fingerprint })
      .andWhere("log.channel = :channel", { channel: channelName })
      .andWhere("log.status = :status", { status: "sent" })
      .andWhere("log.created_at >= :since", { since })
      .orderBy("log.created_at", "DESC")
      .getOne();
  }

  /** Persist a notification-log row so future firing sends can dedupe against it. */
  private async recordAlertNotificationLog(
    notification: AlertNotification,
    channel: NotificationChannelEntity,
    success: boolean,
    error?: string,
  ): Promise<void> {
    const entity = this.notificationLogRepository.create({
      id: uuidv4(),
      organizationId: notification.organizationId,
      type: channel.type,
      channel: channel.name,
      fingerprint: notification.fingerprint ?? null,
      recipient: channel.name,
      subject: notification.title?.slice(0, 500) ?? null,
      status: success ? "sent" : "failed",
      errorMessage: error ?? null,
      retryCount: 0,
      sentAt: success ? new Date() : null,
      deliveredAt: null,
    });
    await this.notificationLogRepository.save(entity);
  }

  async sendReportNotification(
    report: ReportNotification,
    channelIds: string[],
  ): Promise<Array<{ channelId: string; success: boolean; error?: string }>> {
    if (channelIds.length === 0 || !report.organizationId) {
      return [];
    }

    const channels = await this.channelRepository
      .createQueryBuilder("channel")
      .where("channel.id IN (:...ids)", { ids: channelIds })
      .andWhere("channel.organization_id = :organizationId", {
        organizationId: report.organizationId,
      })
      .andWhere("channel.enabled = :enabled", { enabled: true })
      .getMany();

    if (channels.length === 0) {
      this.logger.warn(
        `No enabled notification channels found for report IDs: ${channelIds.join(", ")}`,
      );
      return [];
    }

    const channelsToSend = channels.map((ch) => ({
      type: ch.type,
      config: { [ch.type]: ch.config },
      id: ch.id,
    }));

    const results = await this.notificationSender.sendReportToMultipleChannels(
      channelsToSend,
      report,
    );

    for (const result of results) {
      const channel = channels.find((c) => c.id === result.channelId);
      if (channel) {
        await this.channelRepository.update(channel.id, {
          lastUsedAt: new Date(),
          lastError: result.success ? null : result.error,
          errorCount: result.success ? 0 : (channel.errorCount || 0) + 1,
        });
      }
    }

    return results.map((r) => ({
      channelId: r.channelId,
      success: r.success,
      error: r.error,
    }));
  }
}
