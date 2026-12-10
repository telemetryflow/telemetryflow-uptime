/**
 * FWM Wave 1 — Firewall domain events → Alerting bridge.
 *
 * Turns firewall domain events (threat spike, session-table exhaustion, rule
 * shadowed) into alerting `AlertInstance` records, mirroring the NIC
 * `SensorAlert.handlers.ts` bridge.
 *
 * These are SYSTEM-generated alerts (no user-authored rule), so a stable
 * synthetic `fwm:<type>` rule id is used. A `window` label buckets repeated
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
  ThreatSpikeDetectedEvent,
  SessionTableExhaustionEvent,
  RuleShadowedDetectedEvent,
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

class FirewallAlertRaiser {
  protected readonly logger: Logger;

  constructor(
    protected readonly alertInstanceRepo: IAlertInstanceRepository,
    loggerName: string,
  ) {
    this.logger = new Logger(loggerName);
  }

  protected async raise(params: RaiseAlertParams): Promise<void> {
    const alertRuleId = `fwm:${params.ruleType}`;
    const windowBucket = Math.floor(Date.now() / DEDUP_WINDOW_MS);
    const labels: Record<string, string> = {
      ...params.labels,
      source: 'firewall',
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
        detection_source: 'firewall',
        event_type: params.ruleType,
      },
      impactedResources: params.impactedResources,
    });

    await this.alertInstanceRepo.save(alert);
    this.logger.log(
      `Raised ${params.severity} FWM alert ${alert.getId()} (${params.ruleType}) — ${params.title}`,
    );
  }
}

@EventsHandler(ThreatSpikeDetectedEvent)
export class OnThreatSpikeHandler
  extends FirewallAlertRaiser
  implements IEventHandler<ThreatSpikeDetectedEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnThreatSpikeHandler.name);
  }

  async handle(event: ThreatSpikeDetectedEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: 'threat-spike',
        organizationId: event.organizationId,
        severity: AlertSeverity.CRITICAL,
        title: `Firewall threat spike on device ${event.deviceId}`,
        description:
          `Device ${event.deviceId} emitted ${event.eventsPerMinute} threat events in the last ` +
          `minute (threshold ${event.threshold}/min).`,
        currentValue: event.eventsPerMinute,
        threshold: event.threshold,
        labels: {
          device_id: event.deviceId,
          vendor: event.vendor ?? '',
        },
        impactedResources: [`device:${event.deviceId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnThreatSpike failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

@EventsHandler(SessionTableExhaustionEvent)
export class OnSessionExhaustionHandler
  extends FirewallAlertRaiser
  implements IEventHandler<SessionTableExhaustionEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnSessionExhaustionHandler.name);
  }

  async handle(event: SessionTableExhaustionEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: 'session-exhaustion',
        organizationId: event.organizationId,
        severity: AlertSeverity.WARNING,
        title: `Session table near exhaustion on device ${event.deviceId}`,
        description:
          `Device ${event.deviceId} session-table utilisation is ${event.utilizationPct}% ` +
          `(${event.activeSessions}/${event.sessionLimit}); threshold ${event.threshold}%.`,
        currentValue: event.utilizationPct,
        threshold: event.threshold,
        labels: {
          device_id: event.deviceId,
        },
        impactedResources: [`device:${event.deviceId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnSessionExhaustion failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

@EventsHandler(RuleShadowedDetectedEvent)
export class OnRuleShadowedHandler
  extends FirewallAlertRaiser
  implements IEventHandler<RuleShadowedDetectedEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnRuleShadowedHandler.name);
  }

  async handle(event: RuleShadowedDetectedEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: 'rule-shadowed',
        organizationId: event.organizationId,
        severity: AlertSeverity.INFO,
        title: `Shadowed firewall rule: ${event.ruleName}`,
        description:
          `Rule "${event.ruleName}" on device ${event.deviceId} is shadowed by earlier rule ` +
          `"${event.shadowedByRuleName}" and can never match traffic.`,
        currentValue: 1,
        threshold: 0,
        labels: {
          device_id: event.deviceId,
          rule_id: event.ruleId,
          shadowed_by: event.shadowedByRuleId,
        },
        impactedResources: [`device:${event.deviceId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnRuleShadowed failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

export const FirewallAlertEventHandlers = [
  OnThreatSpikeHandler,
  OnSessionExhaustionHandler,
  OnRuleShadowedHandler,
];
