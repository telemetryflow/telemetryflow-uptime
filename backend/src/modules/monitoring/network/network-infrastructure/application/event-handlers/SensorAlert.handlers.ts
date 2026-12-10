/**
 * NIC Wave 2 — Sensor/device health → Alerting bridge.
 *
 * Turns network-infrastructure sensor domain events (sensor warning/error/
 * recovered, device down/recovered) into alerting `AlertInstance` records,
 * mirroring the NWM `NetworkAlert.handlers.ts` bridge.
 *
 * These are SYSTEM-generated alerts (no user-authored rule), so a stable
 * synthetic `nic:<type>` rule id is used. A `window` label buckets repeated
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
  SensorWarningEvent,
  SensorErrorEvent,
  SensorRecoveredEvent,
  DeviceDownEvent,
  DeviceRecoveredEvent,
} from '../../domain/events';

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

class SensorAlertRaiser {
  protected readonly logger: Logger;

  constructor(
    protected readonly alertInstanceRepo: IAlertInstanceRepository,
    loggerName: string,
  ) {
    this.logger = new Logger(loggerName);
  }

  protected async raise(params: RaiseAlertParams): Promise<void> {
    const alertRuleId = `nic:${params.ruleType}`;
    const windowBucket = Math.floor(Date.now() / DEDUP_WINDOW_MS);
    const labels: Record<string, string> = {
      ...params.labels,
      source: 'network-infrastructure',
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
        detection_source: 'network-infrastructure',
        event_type: params.ruleType,
      },
      impactedResources: params.impactedResources,
    });

    await this.alertInstanceRepo.save(alert);
    this.logger.log(
      `Raised ${params.severity} NIC alert ${alert.getId()} (${params.ruleType}) — ${params.title}`,
    );
  }
}

@EventsHandler(SensorErrorEvent)
export class OnSensorErrorHandler
  extends SensorAlertRaiser
  implements IEventHandler<SensorErrorEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnSensorErrorHandler.name);
  }

  async handle(event: SensorErrorEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: 'sensor-error',
        organizationId: event.organizationId,
        workspaceId: event.workspaceId,
        severity: AlertSeverity.CRITICAL,
        title: `Sensor error: ${event.sensorName} on ${event.deviceName}`,
        description:
          `Sensor ${event.sensorName} (${event.sensorType}) on ${event.deviceName} read ` +
          `${event.value}${event.unit} — error threshold ${event.threshold}${event.unit}.`,
        currentValue: event.value,
        threshold: event.threshold,
        labels: {
          device_id: event.deviceId,
          sensor_id: event.sensorId,
          sensor_type: event.sensorType,
          sensor_name: event.sensorName,
          device_name: event.deviceName,
        },
        impactedResources: [`device:${event.deviceId}`, `sensor:${event.sensorId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnSensorError failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

@EventsHandler(SensorWarningEvent)
export class OnSensorWarningHandler
  extends SensorAlertRaiser
  implements IEventHandler<SensorWarningEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnSensorWarningHandler.name);
  }

  async handle(event: SensorWarningEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: 'sensor-warning',
        organizationId: event.organizationId,
        workspaceId: event.workspaceId,
        severity: AlertSeverity.WARNING,
        title: `Sensor warning: ${event.sensorName} on ${event.deviceName}`,
        description:
          `Sensor ${event.sensorName} (${event.sensorType}) on ${event.deviceName} read ` +
          `${event.value}${event.unit} — warning threshold ${event.threshold}${event.unit}.`,
        currentValue: event.value,
        threshold: event.threshold,
        labels: {
          device_id: event.deviceId,
          sensor_id: event.sensorId,
          sensor_type: event.sensorType,
          sensor_name: event.sensorName,
          device_name: event.deviceName,
        },
        impactedResources: [`device:${event.deviceId}`, `sensor:${event.sensorId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnSensorWarning failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

@EventsHandler(SensorRecoveredEvent)
export class OnSensorRecoveredHandler
  extends SensorAlertRaiser
  implements IEventHandler<SensorRecoveredEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnSensorRecoveredHandler.name);
  }

  async handle(event: SensorRecoveredEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: 'sensor-recovered',
        organizationId: event.organizationId,
        workspaceId: event.workspaceId,
        severity: AlertSeverity.INFO,
        title: `Sensor recovered: ${event.sensorName} on ${event.deviceName}`,
        description:
          `Sensor ${event.sensorName} (${event.sensorType}) on ${event.deviceName} recovered from ` +
          `${event.previousStatus} — now reading ${event.value}${event.unit}.`,
        currentValue: event.value,
        threshold: 0,
        labels: {
          device_id: event.deviceId,
          sensor_id: event.sensorId,
          sensor_type: event.sensorType,
          sensor_name: event.sensorName,
          device_name: event.deviceName,
          recovered_from: event.previousStatus,
        },
        impactedResources: [`device:${event.deviceId}`, `sensor:${event.sensorId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnSensorRecovered failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

@EventsHandler(DeviceDownEvent)
export class OnDeviceDownHandler
  extends SensorAlertRaiser
  implements IEventHandler<DeviceDownEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnDeviceDownHandler.name);
  }

  async handle(event: DeviceDownEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: 'device-down',
        organizationId: event.organizationId,
        workspaceId: event.workspaceId,
        severity: AlertSeverity.CRITICAL,
        title: `Device down: ${event.deviceName}`,
        description:
          `All ${event.totalSensors} sensor(s) on ${event.deviceName} are in error ` +
          `(${event.erroredSensors}/${event.totalSensors}); device rolled up to down.`,
        currentValue: event.erroredSensors,
        threshold: event.totalSensors,
        labels: {
          device_id: event.deviceId,
          device_name: event.deviceName,
        },
        impactedResources: [`device:${event.deviceId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnDeviceDown failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

@EventsHandler(DeviceRecoveredEvent)
export class OnDeviceRecoveredHandler
  extends SensorAlertRaiser
  implements IEventHandler<DeviceRecoveredEvent>
{
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    alertInstanceRepo: IAlertInstanceRepository,
  ) {
    super(alertInstanceRepo, OnDeviceRecoveredHandler.name);
  }

  async handle(event: DeviceRecoveredEvent): Promise<void> {
    try {
      await this.raise({
        ruleType: 'device-recovered',
        organizationId: event.organizationId,
        workspaceId: event.workspaceId,
        severity: AlertSeverity.INFO,
        title: `Device recovered: ${event.deviceName}`,
        description:
          `${event.deviceName} rolled back up to ok (${event.totalSensors} sensor(s) tracked).`,
        currentValue: 0,
        threshold: event.totalSensors,
        labels: {
          device_id: event.deviceId,
          device_name: event.deviceName,
        },
        impactedResources: [`device:${event.deviceId}`],
      });
    } catch (err) {
      this.logger.error(
        `OnDeviceRecovered failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

export const SensorAlertEventHandlers = [
  OnSensorErrorHandler,
  OnSensorWarningHandler,
  OnSensorRecoveredHandler,
  OnDeviceDownHandler,
  OnDeviceRecoveredHandler,
];
