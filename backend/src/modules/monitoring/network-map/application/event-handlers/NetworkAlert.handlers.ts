/**
 * NWM Wave 4 — Network-health → Alerting bridge.
 *
 * Turns network-map domain events (device unreachable, link saturation, topology
 * change, trap storm, interface flap, probe failure) into alerting `AlertInstance`
 * records, following the same pattern as the anomaly-detection bridge
 * (`OnAnomalyDetected.handler.ts`).
 *
 * These are SYSTEM-generated alerts: network-health conditions have no
 * user-authored alert rule, so a stable synthetic `nwm:<type>` rule id is used.
 * Cross-signal correlation is carried on the alert via `impactedResources`
 * (device / interface / target ids) and `labels`, which the operations surfaces
 * already join on to link an alert to its metrics / logs / traces / infra.
 *
 * Deduplication: a `window` label buckets repeated events so a storm produces
 * ONE alert per (entity, window) instead of thousands. The dedup fingerprint is
 * computed with the SAME algorithm the aggregate uses so `findByFingerprint`
 * matches the persisted value.
 */
import { EventsHandler, IEventHandler } from "@nestjs/cqrs";
import { alertFingerprint } from "@/shared/utils/fingerprint";
import { Inject, Logger } from "@nestjs/common";
import {
  ALERT_INSTANCE_REPOSITORY,
  IAlertInstanceRepository,
} from "@/modules/alerting/domain/repositories/IAlertInstanceRepository";
import {
  AlertInstance,
  AlertInstanceStatus,
} from "@/modules/alerting/domain/aggregates/AlertInstance";
import { AlertSeverity } from "@/modules/alerting/domain/value-objects";

import { DeviceUnreachableEvent } from "../../domain/events/DeviceUnreachable.event";
import { LinkSaturationEvent } from "../../domain/events/LinkSaturation.event";
import { TopologyChangedEvent } from "../../domain/events/TopologyChanged.event";
import { TrapStormEvent } from "../../domain/events/TrapStorm.event";
import { InterfaceFlapEvent } from "../../domain/events/InterfaceFlap.event";
import { ProbeFailureEvent } from "../../domain/events/ProbeFailure.event";

const DEDUP_WINDOW_MS = 3_600_000; // 1 hour — one alert per entity per hour

interface RaiseAlertParams {
  ruleType: string;
  organizationId: string;
  workspaceId?: string;
  severity: AlertSeverity;
  title: string;
  description: string;
  currentValue: number;
  threshold: number;
  labels: Record<string, string>;
  impactedResources: string[];
}

/**
 * Mirrors `AlertInstance.generateFingerprint` (alertRuleId + sorted labels) so
 * the dedup lookup matches the fingerprint the aggregate will persist.
 */

class NetworkAlertRaiser {
  protected readonly logger: Logger;

  constructor(
    protected readonly alertInstanceRepo: IAlertInstanceRepository,
    loggerName: string,
  ) {
    this.logger = new Logger(loggerName);
  }

  protected async raise(params: RaiseAlertParams): Promise<void> {
    const alertRuleId = `nwm:${params.ruleType}`;
    const windowBucket = Math.floor(Date.now() / DEDUP_WINDOW_MS);
    const labels: Record<string, string> = {
      ...params.labels,
      source: "network-monitoring",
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
      workspaceId: params.workspaceId,
      severity: params.severity,
      title: params.title,
      description: params.description,
      currentValue: params.currentValue,
      threshold: params.threshold,
      labels,
      annotations: {
        detection_source: "network-monitoring",
        event_type: params.ruleType,
      },
      impactedResources: params.impactedResources,
    });

    await this.alertInstanceRepo.save(alert);
    this.logger.log(
      `Raised ${params.severity} network alert ${alert.getId()} (${params.ruleType}) — ${params.title}`,
    );
  }
}

@EventsHandler(DeviceUnreachableEvent)
export class OnDeviceUnreachableHandler
  extends NetworkAlertRaiser
  implements IEventHandler<DeviceUnreachableEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnDeviceUnreachableHandler.name);
  }

  async handle(event: DeviceUnreachableEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: "device-unreachable",
        organizationId: event.organizationId,
        workspaceId: event.workspaceId,
        severity: AlertSeverity.CRITICAL,
        title: `Device unreachable: ${event.deviceName}`,
        description:
          `${event.deviceName}${event.ipAddress ? ` (${event.ipAddress})` : ""} has ` +
          `missed ${event.consecutiveFailures} consecutive polls` +
          `${event.lastSeenAt ? `; last seen ${event.lastSeenAt.toISOString()}` : ""}.`,
        currentValue: event.consecutiveFailures,
        threshold: 0,
        labels: {
          device_id: event.deviceId,
          device_name: event.deviceName,
          ...(event.ipAddress ? { ip_address: event.ipAddress } : {}),
        },
        impactedResources: [`device:${event.deviceId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnDeviceUnreachable failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

@EventsHandler(LinkSaturationEvent)
export class OnLinkSaturationHandler
  extends NetworkAlertRaiser
  implements IEventHandler<LinkSaturationEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnLinkSaturationHandler.name);
  }

  async handle(event: LinkSaturationEvent): Promise<void> {
    try {
      const severity =
        event.utilizationPct >= 95 ? AlertSeverity.CRITICAL : AlertSeverity.WARNING;
      await this.raise({
        ruleType: "link-saturation",
        organizationId: event.organizationId,
        workspaceId: event.workspaceId,
        severity,
        title: `Link saturation: ${event.deviceName} ${event.ifName} (${event.direction})`,
        description:
          `Interface ${event.ifName} on ${event.deviceName} is running at ` +
          `${event.utilizationPct.toFixed(1)}% ${event.direction}-bound utilisation ` +
          `(threshold ${event.thresholdPct.toFixed(1)}%).`,
        currentValue: event.utilizationPct,
        threshold: event.thresholdPct,
        labels: {
          device_id: event.deviceId,
          device_name: event.deviceName,
          if_name: event.ifName,
          direction: event.direction,
        },
        impactedResources: [
          `device:${event.deviceId}`,
          `interface:${event.deviceId}/${event.ifName}`,
        ],
      });
    } catch (err) {
      this.logger.error(
        `OnLinkSaturation failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

@EventsHandler(TopologyChangedEvent)
export class OnTopologyChangedHandler
  extends NetworkAlertRaiser
  implements IEventHandler<TopologyChangedEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnTopologyChangedHandler.name);
  }

  async handle(event: TopologyChangedEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: "topology-changed",
        organizationId: event.organizationId,
        workspaceId: event.workspaceId,
        severity: AlertSeverity.INFO,
        title: `Topology change: ${event.changeType.replace("_", " ")}`,
        description: event.description,
        currentValue: 1,
        threshold: 0,
        labels: {
          change_type: event.changeType,
          entity_id: event.entityId,
        },
        impactedResources: [`topology:${event.entityId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnTopologyChanged failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

@EventsHandler(TrapStormEvent)
export class OnTrapStormHandler
  extends NetworkAlertRaiser
  implements IEventHandler<TrapStormEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnTrapStormHandler.name);
  }

  async handle(event: TrapStormEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: "trap-storm",
        organizationId: event.organizationId,
        workspaceId: event.workspaceId,
        severity: AlertSeverity.CRITICAL,
        title: `SNMP trap storm: ${event.deviceName}`,
        description:
          `${event.deviceName} emitted ${event.trapCount} SNMP traps in ` +
          `${event.windowSeconds}s (threshold ${event.thresholdCount}).`,
        currentValue: event.trapCount,
        threshold: event.thresholdCount,
        labels: {
          device_id: event.deviceId,
          device_name: event.deviceName,
          window_seconds: String(event.windowSeconds),
        },
        impactedResources: [`device:${event.deviceId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnTrapStorm failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

@EventsHandler(InterfaceFlapEvent)
export class OnInterfaceFlapHandler
  extends NetworkAlertRaiser
  implements IEventHandler<InterfaceFlapEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnInterfaceFlapHandler.name);
  }

  async handle(event: InterfaceFlapEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: "interface-flap",
        organizationId: event.organizationId,
        workspaceId: event.workspaceId,
        severity: AlertSeverity.WARNING,
        title: `Interface flapping: ${event.deviceName} ${event.ifName}`,
        description:
          `Interface ${event.ifName} on ${event.deviceName} changed state ` +
          `${event.flapCount} times in ${event.windowSeconds}s.`,
        currentValue: event.flapCount,
        threshold: 0,
        labels: {
          device_id: event.deviceId,
          device_name: event.deviceName,
          if_name: event.ifName,
          window_seconds: String(event.windowSeconds),
        },
        impactedResources: [
          `device:${event.deviceId}`,
          `interface:${event.deviceId}/${event.ifName}`,
        ],
      });
    } catch (err) {
      this.logger.error(
        `OnInterfaceFlap failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

@EventsHandler(ProbeFailureEvent)
export class OnProbeFailureHandler
  extends NetworkAlertRaiser
  implements IEventHandler<ProbeFailureEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnProbeFailureHandler.name);
  }

  async handle(event: ProbeFailureEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: "probe-failure",
        organizationId: event.organizationId,
        workspaceId: event.workspaceId,
        severity: AlertSeverity.CRITICAL,
        title: `Probe failure: ${event.targetName}`,
        description:
          `${event.probeType} probe against ${event.targetName} failed ` +
          `${event.consecutiveFailures} consecutive times.`,
        currentValue: event.consecutiveFailures,
        threshold: 0,
        labels: {
          target_id: event.targetId,
          target_name: event.targetName,
          probe_type: event.probeType,
        },
        impactedResources: [`probe-target:${event.targetId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnProbeFailure failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

export const NetworkAlertEventHandlers = [
  OnDeviceUnreachableHandler,
  OnLinkSaturationHandler,
  OnTopologyChangedHandler,
  OnTrapStormHandler,
  OnInterfaceFlapHandler,
  OnProbeFailureHandler,
];
