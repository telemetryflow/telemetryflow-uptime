import { Injectable, Logger } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { SessionTableExhaustionEvent } from '../../domain/events';

/** One session-table telemetry sample pushed by an agent connector. */
export interface SessionSampleInput {
  deviceId: string;
  activeSessions: number;
  sessionLimit: number;
  sessionUtilizationPct?: number;
  cps?: number;
  tcpSessions?: number;
  udpSessions?: number;
  icmpSessions?: number;
  tenantId?: string;
  /** ISO-8601; defaults to now if omitted. */
  timestamp?: string;
}

/** Session-table exhaustion threshold (utilisation %). */
const EXHAUSTION_THRESHOLD_PCT = 80;

/**
 * Ingests firewall session-table telemetry into ClickHouse
 * (db_firewall_sessions) and emits a SessionTableExhaustionEvent when a
 * device's utilisation crosses the threshold. A ClickHouse failure is logged,
 * never thrown.
 */
@Injectable()
export class SessionIngestionService {
  private readonly logger = new Logger(SessionIngestionService.name);

  constructor(
    private readonly clickHouseService: ClickHouseService,
    private readonly eventBus: EventBus,
  ) {}

  private utilization(s: SessionSampleInput): number {
    if (s.sessionUtilizationPct !== undefined) return s.sessionUtilizationPct;
    if (s.sessionLimit > 0) return (s.activeSessions / s.sessionLimit) * 100;
    return 0;
  }

  async ingest(
    organizationId: string,
    samples: SessionSampleInput[],
  ): Promise<{ ingested: number }> {
    if (!samples.length) return { ingested: 0 };

    const nowStr = new Date().toISOString().replace('T', ' ').replace('Z', '');

    const rows = samples.map((s) => {
      const util = this.utilization(s);
      if (util > EXHAUSTION_THRESHOLD_PCT) {
        this.eventBus.publish(
          new SessionTableExhaustionEvent(
            organizationId,
            s.deviceId,
            Math.round(util * 100) / 100,
            EXHAUSTION_THRESHOLD_PCT,
            s.activeSessions,
            s.sessionLimit,
            s.tenantId,
          ),
        );
      }
      return {
        timestamp: s.timestamp
          ? s.timestamp.replace('T', ' ').replace('Z', '')
          : nowStr,
        organization_id: organizationId,
        device_id: s.deviceId,
        active_sessions: s.activeSessions,
        session_limit: s.sessionLimit,
        session_utilization_pct: Math.round(util * 100) / 100,
        cps: s.cps ?? 0,
        tcp_sessions: s.tcpSessions ?? 0,
        udp_sessions: s.udpSessions ?? 0,
        icmp_sessions: s.icmpSessions ?? 0,
      };
    });

    const db = this.clickHouseService.getDatabase();
    try {
      await this.clickHouseService.getClient().insert({
        table: `${db}.db_firewall_sessions`,
        values: rows,
        format: 'JSONEachRow',
        clickhouse_settings: { async_insert: 1, wait_for_async_insert: 1 },
      });
      return { ingested: rows.length };
    } catch (err: any) {
      this.logger.error(`session insert failed: ${err?.message}`);
      return { ingested: 0 };
    }
  }
}
