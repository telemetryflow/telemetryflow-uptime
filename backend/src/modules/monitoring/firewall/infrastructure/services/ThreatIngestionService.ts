import { Injectable, Logger } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { ThreatSpikeDetectedEvent } from '../../domain/events';
import {
  resolveMitreTechnique,
} from '../../domain/constants/ThreatMitreMap';
import {
  clampSeverity,
  resolveDefaultSeverity,
} from '../../domain/constants/ThreatSeverityMap';

/** One canonical threat event pushed by an agent connector / syslog listener. */
export interface ThreatEventInput {
  deviceId: string;
  vendor?: string;
  severity?: number;
  threatType: string;
  srcIp: string;
  srcPort?: number;
  dstIp: string;
  dstPort?: number;
  protocol?: string;
  application?: string;
  urlCategory?: string;
  action: string;
  ruleName?: string;
  threatId?: string;
  threatName?: string;
  mitreTechnique?: string;
  tenantId?: string;
  /** ISO-8601; defaults to now if omitted. */
  timestamp?: string;
}

/** 5-second dedup window keyed by device/threat/src/dst/dst-port. */
const DEDUP_WINDOW_MS = 5_000;
/** Threat-spike threshold: events/min/device. */
const SPIKE_THRESHOLD_PER_MIN = 500;
const SPIKE_WINDOW_MS = 60_000;

interface DedupEntry {
  lastSeen: number;
}

/**
 * Ingests firewall threat events into ClickHouse (db_firewall_threat_events),
 * folds near-duplicate bursts into repeat_count via an IN-MEMORY, PER-PROCESS
 * 5-second dedup window, resolves default severity + MITRE technique, and emits
 * a ThreatSpikeDetectedEvent when a single device exceeds the per-minute
 * threshold. NOTE: the dedup + spike maps are per-process — on a multi-replica
 * deployment each replica tracks its own window; a durable store can replace
 * these Maps in a later wave. A ClickHouse failure is logged, never thrown.
 */
@Injectable()
export class ThreatIngestionService {
  private readonly logger = new Logger(ThreatIngestionService.name);

  /** dedupKey → last-seen epoch ms (per-process). */
  private readonly dedupMap = new Map<string, DedupEntry>();
  /** deviceId → rolling one-minute event timestamps (per-process). */
  private readonly spikeWindows = new Map<string, number[]>();

  constructor(
    private readonly clickHouseService: ClickHouseService,
    private readonly eventBus: EventBus,
  ) {}

  private dedupKey(e: ThreatEventInput): string {
    return [
      e.deviceId,
      e.threatId ?? '',
      e.srcIp,
      e.dstIp,
      e.dstPort ?? 0,
    ].join('|');
  }

  private trackSpike(organizationId: string, e: ThreatEventInput, now: number): void {
    const win = this.spikeWindows.get(e.deviceId) ?? [];
    win.push(now);
    // keep only the last minute
    const cutoff = now - SPIKE_WINDOW_MS;
    const pruned = win.filter((t) => t >= cutoff);
    this.spikeWindows.set(e.deviceId, pruned);

    if (pruned.length > SPIKE_THRESHOLD_PER_MIN) {
      this.eventBus.publish(
        new ThreatSpikeDetectedEvent(
          organizationId,
          e.deviceId,
          pruned.length,
          SPIKE_THRESHOLD_PER_MIN,
          e.vendor,
          e.tenantId,
        ),
      );
      // reset so we raise once per breach, not on every subsequent event
      this.spikeWindows.set(e.deviceId, []);
    }
  }

  async ingest(
    organizationId: string,
    events: ThreatEventInput[],
  ): Promise<{ ingested: number }> {
    if (!events.length) return { ingested: 0 };

    const now = Date.now();
    const nowStr = new Date(now).toISOString().replace('T', ' ').replace('Z', '');

    // Fold intra-batch + cross-batch near-duplicates into repeat_count.
    const folded = new Map<string, { row: Record<string, any>; count: number }>();
    for (const e of events) {
      this.trackSpike(organizationId, e, now);

      const key = this.dedupKey(e);
      const prior = this.dedupMap.get(key);
      const recentlySeen = prior && now - prior.lastSeen < DEDUP_WINDOW_MS;
      this.dedupMap.set(key, { lastSeen: now });

      if (folded.has(key)) {
        folded.get(key)!.count += 1;
        continue;
      }
      if (recentlySeen) {
        // Already counted within the window in a prior batch — drop to avoid
        // double counting (best-effort per-process dedup).
        continue;
      }

      const severity =
        e.severity !== undefined
          ? clampSeverity(e.severity)
          : resolveDefaultSeverity(e.threatType);
      const mitre = e.mitreTechnique || resolveMitreTechnique(e.threatType);

      folded.set(key, {
        count: 1,
        row: {
          timestamp: e.timestamp
            ? e.timestamp.replace('T', ' ').replace('Z', '')
            : nowStr,
          organization_id: organizationId,
          tenant_id: e.tenantId ?? '',
          device_id: e.deviceId,
          vendor: e.vendor ?? '',
          severity,
          threat_type: e.threatType,
          src_ip: e.srcIp,
          src_port: e.srcPort ?? 0,
          dst_ip: e.dstIp,
          dst_port: e.dstPort ?? 0,
          protocol: e.protocol ?? '',
          application: e.application ?? '',
          url_category: e.urlCategory ?? '',
          action: e.action,
          rule_name: e.ruleName ?? '',
          threat_id: e.threatId ?? '',
          threat_name: e.threatName ?? '',
          mitre_technique: mitre,
        },
      });
    }

    const rows = Array.from(folded.values()).map((f) => ({
      ...f.row,
      repeat_count: f.count,
    }));
    if (!rows.length) return { ingested: 0 };

    const db = this.clickHouseService.getDatabase();
    try {
      await this.clickHouseService.getClient().insert({
        table: `${db}.db_firewall_threat_events`,
        values: rows,
        format: 'JSONEachRow',
        clickhouse_settings: { async_insert: 1, wait_for_async_insert: 1 },
      });
      return { ingested: rows.length };
    } catch (err: any) {
      this.logger.error(`threat-event insert failed: ${err?.message}`);
      return { ingested: 0 };
    }
  }
}
