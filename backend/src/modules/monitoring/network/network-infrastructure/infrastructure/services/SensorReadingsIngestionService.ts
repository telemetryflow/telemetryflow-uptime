import { Injectable, Logger } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { NetworkSensorEntity } from '../persistence/entities/NetworkSensor.entity';
import { AvailabilityRecorderService } from './AvailabilityRecorderService';
import {
  SensorWarningEvent,
  SensorErrorEvent,
  SensorRecoveredEvent,
  DeviceDownEvent,
  DeviceRecoveredEvent,
} from '../../domain/events';

/**
 * One sensor reading pushed by the TelemetryFlow Agent's SNMP/ICMP/HTTP sensor
 * collectors. The agent already resolved the value + unit; the backend persists
 * the sample, updates the sensor's last-known state, and runs threshold
 * hysteresis to raise state-change events.
 */
export interface SensorReadingSample {
  sensorId: string;
  deviceId: string;
  value: number;
  unit?: string;
  status?: string;
  /** ISO-8601; defaults to now if omitted. */
  timestamp?: string;
}

/** Recovery clear threshold = threshold × CLEAR_FACTOR (hysteresis band). */
const CLEAR_FACTOR = 0.9;

/** Consecutive breaching readings required before a state transition. */
const CONFIRMATION_SAMPLES = 1;

type SensorState = 'ok' | 'warning' | 'error';
const STATE_RANK: Record<SensorState, number> = { ok: 0, warning: 1, error: 2 };

/**
 * Per-process transient counters for hysteresis confirmation. Keyed by sensorId.
 * NOTE: this is IN-MEMORY and per-process — it is intentionally simple for this
 * wave. On a multi-replica deployment each replica tracks its own confirmation
 * counters; a durable store can replace this Map in a later wave.
 */
interface TransientState {
  state: SensorState;
  pendingState: SensorState;
  pendingCount: number;
}

/**
 * Ingests real network sensor readings into ClickHouse
 * (network_sensor_readings), updates the PostgreSQL network_sensors row's
 * last_value/last_status/last_error, and evaluates thresholds with hysteresis to
 * publish sensor + device state-change domain events. A ClickHouse failure is
 * logged, never thrown (ingestion must not 500 the agent).
 */
@Injectable()
export class SensorReadingsIngestionService {
  private readonly logger = new Logger(SensorReadingsIngestionService.name);

  /** sensorId → transient hysteresis state (per-process). */
  private readonly sensorStates = new Map<string, TransientState>();
  /** deviceId → last rolled-up device state (per-process). */
  private readonly deviceStates = new Map<string, 'ok' | 'down'>();

  constructor(
    private readonly clickHouseService: ClickHouseService,
    private readonly eventBus: EventBus,
    @InjectRepository(NetworkSensorEntity)
    private readonly sensorRepo: Repository<NetworkSensorEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly availabilityRecorder: AvailabilityRecorderService,
  ) {}

  async ingest(
    organizationId: string,
    readings: SensorReadingSample[],
    workspaceId?: string,
  ): Promise<{ ingested: number }> {
    if (!readings.length) return { ingested: 0 };

    // Load the sensor rows this batch touches (org-scoped, non-deleted).
    const sensorIds = Array.from(new Set(readings.map((r) => r.sensorId)));
    const sensors = await this.sensorRepo.find({
      where: { id: In(sensorIds), organizationId },
    });
    const sensorById = new Map(sensors.map((s) => [s.id, s]));

    // Resolve device display names for events.
    const deviceIds = Array.from(new Set(sensors.map((s) => s.deviceId)));
    const deviceNames = await this.loadDeviceNames(organizationId, deviceIds);

    const inserted = await this.insertReadings(organizationId, readings, sensorById, workspaceId);
    if (inserted === 0) return { ingested: 0 };

    // Evaluate + persist last-known state per sensor, publishing state-change events.
    for (const reading of readings) {
      const sensor = sensorById.get(reading.sensorId);
      if (!sensor) continue;
      await this.evaluateSensor(sensor, reading, deviceNames.get(sensor.deviceId) ?? sensor.deviceId);
    }

    // Roll up device state from the (now-updated) sensor states.
    for (const deviceId of deviceIds) {
      await this.evaluateDevice(organizationId, deviceId, deviceNames.get(deviceId) ?? deviceId, workspaceId);
    }

    return { ingested: inserted };
  }

  private async loadDeviceNames(
    organizationId: string,
    deviceIds: string[],
  ): Promise<Map<string, string>> {
    if (!deviceIds.length) return new Map();
    try {
      const rows: Array<{ id: string; name: string }> = await this.dataSource.query(
        `SELECT id, name FROM network_devices
          WHERE organization_id = $1 AND id = ANY($2::uuid[])`,
        [organizationId, deviceIds],
      );
      return new Map(rows.map((r) => [r.id, r.name]));
    } catch (err: any) {
      this.logger.warn(`device-name lookup failed: ${err?.message}`);
      return new Map();
    }
  }

  private async insertReadings(
    organizationId: string,
    readings: SensorReadingSample[],
    sensorById: Map<string, NetworkSensorEntity>,
    workspaceId?: string,
  ): Promise<number> {
    const db = this.clickHouseService.getDatabase();
    const table = `${db}.network_sensor_readings`;
    const now = new Date().toISOString().replace('T', ' ').replace('Z', '');

    const rows = readings
      .filter((r) => sensorById.has(r.sensorId))
      .map((r) => {
        const sensor = sensorById.get(r.sensorId)!;
        return {
          timestamp: r.timestamp
            ? r.timestamp.replace('T', ' ').replace('Z', '')
            : now,
          organization_id: organizationId,
          workspace_id: workspaceId ?? sensor.workspaceId ?? '',
          probe_id: sensor.probeId,
          device_id: r.deviceId,
          sensor_id: r.sensorId,
          sensor_type: sensor.sensorType,
          metric_name: sensor.sensorType,
          value: r.value,
          status: r.status ?? '',
          unit: r.unit ?? '',
        };
      });

    if (!rows.length) return 0;

    try {
      await this.clickHouseService.getClient().insert({
        table,
        values: rows,
        format: 'JSONEachRow',
        // WITHOUT these settings the raw client insert silently no-ops on this
        // ClickHouse build (matches the working metric/log/trace inserts).
        clickhouse_settings: { async_insert: 1, wait_for_async_insert: 1 },
      });
      return rows.length;
    } catch (err: any) {
      this.logger.error(`sensor-reading insert failed: ${err?.message}`);
      return 0;
    }
  }

  /** True when `value` breaches `threshold` for the given direction. */
  private breaches(value: number, threshold: number, direction: string): boolean {
    return direction === 'below' ? value <= threshold : value >= threshold;
  }

  /**
   * Direction-aware clear threshold. For `above` sensors the band sits BELOW the
   * threshold (threshold × 0.9); for `below` sensors it sits ABOVE
   * (threshold ÷ 0.9), so a value must recover past the band, not just touch the
   * threshold, before the state de-escalates.
   */
  private clearThreshold(threshold: number, direction: string): number {
    return direction === 'below' ? threshold / CLEAR_FACTOR : threshold * CLEAR_FACTOR;
  }

  /**
   * Compute the desired sensor state with hysteresis: escalate on the raw
   * thresholds, de-escalate only once the value clears the hysteresis band.
   */
  private desiredState(
    value: number,
    current: SensorState,
    warningThreshold: number | undefined,
    errorThreshold: number | undefined,
    direction: string,
  ): SensorState {
    // Escalation level from raw thresholds.
    let rawLevel: SensorState = 'ok';
    if (errorThreshold != null && this.breaches(value, errorThreshold, direction)) {
      rawLevel = 'error';
    } else if (warningThreshold != null && this.breaches(value, warningThreshold, direction)) {
      rawLevel = 'warning';
    }

    // De-escalation level from clear (hysteresis-band) thresholds.
    let clearLevel: SensorState = 'ok';
    if (
      errorThreshold != null &&
      this.breaches(value, this.clearThreshold(errorThreshold, direction), direction)
    ) {
      clearLevel = 'error';
    } else if (
      warningThreshold != null &&
      this.breaches(value, this.clearThreshold(warningThreshold, direction), direction)
    ) {
      clearLevel = 'warning';
    }

    if (STATE_RANK[rawLevel] > STATE_RANK[current]) return rawLevel; // escalate
    if (STATE_RANK[rawLevel] < STATE_RANK[current]) return clearLevel; // de-escalate past band
    return current;
  }

  private async evaluateSensor(
    sensor: NetworkSensorEntity,
    reading: SensorReadingSample,
    deviceName: string,
  ): Promise<void> {
    const direction = (sensor.thresholdDirection ?? 'above').toLowerCase();
    const currentTransient: TransientState = this.sensorStates.get(sensor.id) ?? {
      state: (['ok', 'warning', 'error'].includes(sensor.lastStatus)
        ? (sensor.lastStatus as SensorState)
        : 'ok'),
      pendingState: 'ok',
      pendingCount: 0,
    };

    const desired = this.desiredState(
      reading.value,
      currentTransient.state,
      sensor.warningThreshold ?? undefined,
      sensor.errorThreshold ?? undefined,
      direction,
    );

    // Confirmation-sample gating: require N consecutive readings agreeing on the
    // new target before committing a state transition.
    let transitioned = false;
    let previousState = currentTransient.state;
    if (desired === currentTransient.state) {
      currentTransient.pendingState = desired;
      currentTransient.pendingCount = 0;
    } else if (desired === currentTransient.pendingState) {
      currentTransient.pendingCount += 1;
      if (currentTransient.pendingCount >= CONFIRMATION_SAMPLES) {
        previousState = currentTransient.state;
        currentTransient.state = desired;
        currentTransient.pendingCount = 0;
        transitioned = true;
      }
    } else {
      currentTransient.pendingState = desired;
      currentTransient.pendingCount = 1;
      if (CONFIRMATION_SAMPLES <= 1) {
        previousState = currentTransient.state;
        currentTransient.state = desired;
        currentTransient.pendingCount = 0;
        transitioned = true;
      }
    }
    this.sensorStates.set(sensor.id, currentTransient);

    // Persist last-known state on the PG row regardless of transition.
    const newStatus = currentTransient.state;
    await this.sensorRepo.update(
      { id: sensor.id },
      {
        lastValue: reading.value,
        lastStatus: newStatus,
        lastError:
          reading.status && reading.status !== 'ok' && reading.status !== ''
            ? reading.status
            : null,
        updatedAt: new Date(),
      },
    );

    if (!transitioned) return;

    const unit = reading.unit ?? '';
    if (newStatus === 'error') {
      this.eventBus.publish(
        new SensorErrorEvent(
          sensor.id, sensor.organizationId, sensor.deviceId, deviceName,
          sensor.name, sensor.sensorType, reading.value,
          sensor.errorThreshold ?? 0, unit, sensor.workspaceId,
        ),
      );
    } else if (newStatus === 'warning') {
      this.eventBus.publish(
        new SensorWarningEvent(
          sensor.id, sensor.organizationId, sensor.deviceId, deviceName,
          sensor.name, sensor.sensorType, reading.value,
          sensor.warningThreshold ?? 0, unit, sensor.workspaceId,
        ),
      );
    } else if (newStatus === 'ok' && previousState !== 'ok') {
      this.eventBus.publish(
        new SensorRecoveredEvent(
          sensor.id, sensor.organizationId, sensor.deviceId, deviceName,
          sensor.name, sensor.sensorType, reading.value,
          previousState, unit, sensor.workspaceId,
        ),
      );
    }
  }

  /**
   * Device rollup: a device is `down` when it has sensors and ALL of them are in
   * `error`; otherwise `ok`. Publishes DeviceDown / DeviceRecovered on a change.
   */
  private async evaluateDevice(
    organizationId: string,
    deviceId: string,
    deviceName: string,
    workspaceId?: string,
  ): Promise<void> {
    const rows = await this.sensorRepo
      .createQueryBuilder('s')
      .select('s.last_status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('s.organization_id = :organizationId', { organizationId })
      .andWhere('s.device_id = :deviceId', { deviceId })
      .andWhere('s.deleted_at IS NULL')
      .groupBy('s.last_status')
      .getRawMany<{ status: string; count: string }>();

    let total = 0;
    let errored = 0;
    for (const r of rows) {
      const c = parseInt(r.count, 10);
      total += c;
      if (r.status === 'error') errored += c;
    }

    const rolledUp: 'ok' | 'down' = total > 0 && errored === total ? 'down' : 'ok';
    const previous = this.deviceStates.get(deviceId) ?? 'ok';
    if (rolledUp === previous) return;
    this.deviceStates.set(deviceId, rolledUp);

    if (rolledUp === 'down') {
      this.eventBus.publish(
        new DeviceDownEvent(deviceId, organizationId, deviceName, errored, total, workspaceId),
      );
    } else {
      this.eventBus.publish(
        new DeviceRecoveredEvent(deviceId, organizationId, deviceName, total, workspaceId),
      );
    }

    // Wave 4: also log the availability-state transition (best-effort; the
    // recorder swallows its own errors so it can never break ingestion). Reuses
    // the transition detection above — only called on a real device change.
    await this.availabilityRecorder.recordTransition(
      organizationId,
      deviceId,
      rolledUp === 'down' ? 'down' : 'up',
      workspaceId,
    );
  }
}
