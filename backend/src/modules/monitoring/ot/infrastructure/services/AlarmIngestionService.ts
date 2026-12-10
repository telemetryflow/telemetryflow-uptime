import { Injectable, Logger } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import {
  OtCrossZoneViolationEvent,
  OtDeviceDownEvent,
} from '../../domain/events';

/** One alarm event pushed by an agent protocol collector / correlation rule. */
export interface AlarmEventInput {
  deviceId: string;
  deviceName: string;
  severity: number;
  alarmType: string;
  tagName?: string;
  message: string;
  state: string;
  purdueLevel?: number;
  /** ISO-8601; defaults to now if omitted. */
  timestamp?: string;
}

/**
 * Ingests OT alarm events into ClickHouse (db_ot_alarms), and emits:
 *  - OtCrossZoneViolationEvent when alarmType === 'cross_zone_violation'
 *  - OtDeviceDownEvent when alarmType === 'device_down'
 * A ClickHouse failure is logged, never thrown.
 */
@Injectable()
export class AlarmIngestionService {
  private readonly logger = new Logger(AlarmIngestionService.name);

  constructor(
    private readonly clickHouseService: ClickHouseService,
    private readonly eventBus: EventBus,
  ) {}

  private toChTimestamp(iso?: string): string {
    if (iso) return iso.replace('T', ' ').replace('Z', '');
    return new Date().toISOString().replace('T', ' ').replace('Z', '');
  }

  private clampSeverity(s: number): number {
    if (Number.isNaN(s)) return 0;
    return Math.max(0, Math.min(255, Math.trunc(s)));
  }

  async ingest(
    organizationId: string,
    events: AlarmEventInput[],
  ): Promise<{ ingested: number }> {
    if (!events.length) return { ingested: 0 };

    const rows: Record<string, any>[] = [];
    for (const e of events) {
      const purdueLevel = e.purdueLevel ?? 0;
      rows.push({
        timestamp: this.toChTimestamp(e.timestamp),
        organization_id: organizationId,
        device_id: e.deviceId,
        device_name: e.deviceName,
        severity: this.clampSeverity(e.severity),
        alarm_type: e.alarmType,
        tag_name: e.tagName ?? '',
        message: e.message,
        state: e.state,
        purdue_level: purdueLevel,
      });

      if (e.alarmType === 'cross_zone_violation') {
        this.eventBus.publish(
          new OtCrossZoneViolationEvent(
            organizationId,
            e.deviceId,
            e.deviceName,
            purdueLevel,
            e.message,
            e.tagName,
          ),
        );
      } else if (e.alarmType === 'device_down') {
        this.eventBus.publish(
          new OtDeviceDownEvent(
            organizationId,
            e.deviceId,
            e.deviceName,
            purdueLevel,
            e.message,
          ),
        );
      }
    }

    const db = this.clickHouseService.getDatabase();
    try {
      await this.clickHouseService.getClient().insert({
        table: `${db}.db_ot_alarms`,
        values: rows,
        format: 'JSONEachRow',
        clickhouse_settings: { async_insert: 1, wait_for_async_insert: 1 },
      });
      return { ingested: rows.length };
    } catch (err: any) {
      this.logger.error(`alarm insert failed: ${err?.message}`);
      return { ingested: 0 };
    }
  }
}
