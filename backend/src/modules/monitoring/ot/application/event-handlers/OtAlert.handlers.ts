/**
 * OTM Wave 1 — OT domain events → Alerting bridge.
 *
 * Turns OT domain events (cross-zone violation, bad tag quality, device down)
 * into alerting `AlertInstance` records, mirroring the FWM
 * `FirewallAlert.handlers.ts` bridge.
 *
 * These are SYSTEM-generated alerts (no user-authored rule), so a stable
 * synthetic `otm:<type>` rule id is used. A `window` label buckets repeated
 * events per hour so a sustained condition raises ONE alert per (entity, hour),
 * and the dedup fingerprint is computed with the SAME algorithm the aggregate
 * uses so `findByFingerprint` matches the persisted value.
 */
import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { alertFingerprint } from "@/shared/utils/fingerprint";
import { Inject, Logger } from '@nestjs/common';
import {
  ALERT_INSTANCE_REPOSITORY,
  IAlertInstanceRepository,
} from '@/modules/alerting/domain/repositories/IAlertInstanceRepository';
import {
  AlertInstance,
  AlertInstanceStatus,
} from '@/modules/alerting/domain/aggregates/AlertInstance';
import { AlertSeverity } from '@/modules/alerting/domain/value-objects';

import {
  OtCrossZoneViolationEvent,
  OtTagQualityBadEvent,
  OtDeviceDownEvent,
} from '../../domain/events';

const DEDUP_WINDOW_MS = 3_600_000; // 1 hour — one alert per entity per hour

interface RaiseAlertParams {
  ruleType: string;
  organizationId: string;
  severity: AlertSeverity;
  title: string;
  description: string;
  currentValue: number;
  threshold: number;
  labels: Record<string, string>;
  impactedResources: string[];
}

/** Mirrors `AlertInstance.generateFingerprint` (alertRuleId + sorted labels). */

class OtAlertRaiser {
  protected readonly logger: Logger;

  constructor(
    protected readonly alertInstanceRepo: IAlertInstanceRepository,
    loggerName: string,
  ) {
    this.logger = new Logger(loggerName);
  }

  protected async raise(params: RaiseAlertParams): Promise<void> {
    const alertRuleId = `otm:${params.ruleType}`;
    const windowBucket = Math.floor(Date.now() / DEDUP_WINDOW_MS);
    const labels: Record<string, string> = {
      ...params.labels,
      source: 'ot',
      event_type: params.ruleType,
      severity: params.severity,
      window: String(windowBucket),
    };

    const fingerprint = alertFingerprint(alertRuleId, labels);
    const existing = await this.alertInstanceRepo.findByFingerprint(fingerprint);
    if (existing && existing.getStatus() !== AlertInstanceStatus.RESOLVED) {
      return; // already firing for this entity+window
    }

    const alert = AlertInstance.create({
      alertRuleId,
      organizationId: params.organizationId,
      severity: params.severity,
      title: params.title,
      description: params.description,
      currentValue: params.currentValue,
      threshold: params.threshold,
      labels,
      annotations: {
        detection_source: 'ot',
        event_type: params.ruleType,
      },
      impactedResources: params.impactedResources,
    });

    await this.alertInstanceRepo.save(alert);
    this.logger.log(
      `Raised ${params.severity} OTM alert ${alert.getId()} (${params.ruleType}) — ${params.title}`,
    );
  }
}

@EventsHandler(OtCrossZoneViolationEvent)
export class OnOtCrossZoneViolationHandler
  extends OtAlertRaiser
  implements IEventHandler<OtCrossZoneViolationEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnOtCrossZoneViolationHandler.name);
  }

  async handle(event: OtCrossZoneViolationEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: 'cross-zone-violation',
        organizationId: event.organizationId,
        severity: AlertSeverity.CRITICAL,
        title: `OT cross-zone violation on ${event.deviceName}`,
        description:
          `Device ${event.deviceName} (${event.deviceId}) at Purdue level ${event.purdueLevel} ` +
          `triggered a cross-zone policy violation: ${event.message}`,
        currentValue: 1,
        threshold: 0,
        labels: {
          device_id: event.deviceId,
          purdue_level: String(event.purdueLevel),
          tag_name: event.tagName ?? '',
        },
        impactedResources: [`device:${event.deviceId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnOtCrossZoneViolation failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

@EventsHandler(OtTagQualityBadEvent)
export class OnOtTagQualityBadHandler
  extends OtAlertRaiser
  implements IEventHandler<OtTagQualityBadEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnOtTagQualityBadHandler.name);
  }

  async handle(event: OtTagQualityBadEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: 'tag-quality-bad',
        organizationId: event.organizationId,
        severity: AlertSeverity.WARNING,
        title: `Bad tag quality: ${event.tagName}`,
        description:
          `Tag "${event.tagName}" (${event.tagId}) on device ${event.deviceId} transitioned to ` +
          `bad quality (value ${event.value}): ${event.reason}`,
        currentValue: event.value,
        threshold: 0,
        labels: {
          device_id: event.deviceId,
          tag_id: event.tagId,
          tag_name: event.tagName,
        },
        impactedResources: [`device:${event.deviceId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnOtTagQualityBad failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

@EventsHandler(OtDeviceDownEvent)
export class OnOtDeviceDownHandler
  extends OtAlertRaiser
  implements IEventHandler<OtDeviceDownEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnOtDeviceDownHandler.name);
  }

  async handle(event: OtDeviceDownEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: 'device-down',
        organizationId: event.organizationId,
        severity: AlertSeverity.CRITICAL,
        title: `OT device down: ${event.deviceName}`,
        description:
          `Device ${event.deviceName} (${event.deviceId}) at Purdue level ${event.purdueLevel} ` +
          `is reported down: ${event.message}`,
        currentValue: 1,
        threshold: 0,
        labels: {
          device_id: event.deviceId,
          purdue_level: String(event.purdueLevel),
        },
        impactedResources: [`device:${event.deviceId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnOtDeviceDown failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

export const OtAlertEventHandlers = [
  OnOtCrossZoneViolationHandler,
  OnOtTagQualityBadHandler,
  OnOtDeviceDownHandler,
];
