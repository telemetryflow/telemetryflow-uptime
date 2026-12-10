/**
 * OnAnomalyDetected Event Handler
 * Creates an AlertInstance and sends email notifications when an anomaly is detected.
 * Deduplicates by daily fingerprint to prevent alert storms.
 */
import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { Inject, Logger } from '@nestjs/common';
import { AnomalyDetectedEvent } from '../../domain/events/AnomalyDetected.event';
import {
  ALERT_INSTANCE_REPOSITORY,
  IAlertInstanceRepository,
} from '@/modules/alerting/domain/repositories/IAlertInstanceRepository';
import {
  AlertInstance,
  AlertInstanceStatus,
} from '@/modules/alerting/domain/aggregates/AlertInstance';
import type { AlertSeverity } from '@/modules/alerting/domain/value-objects';
import {
  DETECTION_RULE_REPOSITORY,
  IDetectionRuleRepository,
} from '../../domain/repositories/IDetectionRuleRepository';
import { NotificationChannelService } from '@/modules/alerting/application/services/NotificationChannel.service';
import { EmailService } from '@/modules/notification/domain/services/EmailService';

@EventsHandler(AnomalyDetectedEvent)
export class OnAnomalyDetectedHandler implements IEventHandler<AnomalyDetectedEvent> {
  private readonly logger = new Logger(OnAnomalyDetectedHandler.name);

  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    private readonly alertInstanceRepo: IAlertInstanceRepository,
    @Inject(DETECTION_RULE_REPOSITORY)
    private readonly ruleRepo: IDetectionRuleRepository,
    private readonly channelService: NotificationChannelService,
    private readonly emailService: EmailService,
  ) {}

  async handle(event: AnomalyDetectedEvent): Promise<void> {
    try {
      const rule = await this.ruleRepo.findById(event.detectionRuleId, event.organizationId);
      if (!rule || !rule.createAlertOnAnomaly) return;

      // Daily bucket deduplication — one alert per anomaly rule per day per severity
      const dayBucket = Math.floor(event.timestamp.getTime() / 86_400_000);
      const fingerprint = `anomaly:${event.organizationId}:${event.detectionRuleId}:${event.metricName}:${event.severity}:${dayBucket}`;

      const existing = await this.alertInstanceRepo.findByFingerprint(fingerprint);
      if (existing && existing.getStatus() !== AlertInstanceStatus.RESOLVED) return;

      const title = `Anomaly Detected: ${event.metricName}`;
      const description =
        `${event.severity.toUpperCase()} anomaly on ${event.metricName} ` +
        `(score: ${event.anomalyScore.toFixed(3)}, observed: ${event.observedValue.toFixed(4)}, ` +
        `expected: ${event.expectedValue.toFixed(4)})`;

      const alertInstance = AlertInstance.create({
        alertRuleId: event.detectionRuleId,
        organizationId: event.organizationId,
        severity: event.severity as AlertSeverity,
        title,
        description,
        currentValue: event.observedValue,
        threshold: event.expectedValue,
        labels: {
          detection_rule_id: event.detectionRuleId,
          metric_name: event.metricName,
          signal_type: event.signalType,
          severity: event.severity,
          anomaly_score: event.anomalyScore.toFixed(3),
        },
        annotations: {
          detection_source: 'anomaly-detection',
          fingerprint,
        },
      });

      await this.alertInstanceRepo.save(alertInstance);
      this.logger.log(
        `Created AlertInstance ${alertInstance.getId()} for anomaly on ${event.metricName} (${event.severity})`,
      );

      // Email notifications via configured channels
      if (rule.notificationChannelIds?.length) {
        await this.sendNotifications(alertInstance, event, rule.notificationChannelIds);
      }
    } catch (err) {
      this.logger.error(
        `OnAnomalyDetected handler failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private async sendNotifications(
    alertInstance: AlertInstance,
    event: AnomalyDetectedEvent,
    channelIds: string[],
  ): Promise<void> {
    for (const channelId of channelIds) {
      try {
        const channel = await this.channelService.findById(channelId, event.organizationId);
        if (!channel.enabled || channel.type !== 'email') continue;

        const config = channel.config as { email?: { recipients?: string[] } };
        const recipients = config?.email?.recipients;
        if (!recipients?.length) continue;

        await this.emailService.sendAlertNotificationEmail(recipients, {
          alertInstanceId: alertInstance.getId(),
          alertRuleId: event.detectionRuleId,
          alertRuleName: `Anomaly: ${event.metricName}`,
          severity: event.severity,
          status: 'firing',
          title: alertInstance.getTitle(),
          description: alertInstance.getDescription(),
          currentValue: event.observedValue,
          threshold: event.expectedValue,
          labels: alertInstance.getLabels(),
          startsAt: event.timestamp,
          fingerprint: alertInstance.getFingerprint(),
        });

        alertInstance.recordNotificationSent(channelId);
        this.logger.debug(`Notification sent via channel ${channelId} for anomaly ${event.metricName}`);
      } catch (err) {
        this.logger.warn(
          `Failed to send notification via channel ${channelId}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    if (alertInstance.getNotificationsSent().length > 0) {
      await this.alertInstanceRepo.save(alertInstance);
    }
  }
}
