import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { FirewallRuleEntity } from '../persistence/entities/FirewallRule.entity';
import { RuleAnalyticsService } from '../../application/services/RuleAnalyticsService';

/** One per-rule hit-count sample pushed by an agent connector. */
export interface RuleHitInput {
  deviceId: string;
  ruleId: string;
  ruleName?: string;
  hitCount: number;
  /** ISO-8601; defaults to now if omitted. */
  timestamp?: string;
}

/**
 * Ingests firewall per-rule hit counts into ClickHouse (db_firewall_rule_hits),
 * updates the PostgreSQL firewall_rules.hit_count / last_hit_at, then re-runs
 * rule analytics (unused/shadowed/permissive/duplicate) on each touched device.
 * A ClickHouse failure is logged, never thrown.
 */
@Injectable()
export class RuleHitIngestionService {
  private readonly logger = new Logger(RuleHitIngestionService.name);

  constructor(
    private readonly clickHouseService: ClickHouseService,
    @InjectRepository(FirewallRuleEntity)
    private readonly ruleRepo: Repository<FirewallRuleEntity>,
    private readonly ruleAnalytics: RuleAnalyticsService,
  ) {}

  async ingest(
    organizationId: string,
    hits: RuleHitInput[],
  ): Promise<{ ingested: number }> {
    if (!hits.length) return { ingested: 0 };

    const nowIso = new Date();
    const nowStr = nowIso.toISOString().replace('T', ' ').replace('Z', '');

    // ── 1. Insert time-series rows into ClickHouse ────────────────────────────
    const rows = hits.map((h) => ({
      timestamp: h.timestamp
        ? h.timestamp.replace('T', ' ').replace('Z', '')
        : nowStr,
      organization_id: organizationId,
      device_id: h.deviceId,
      rule_id: h.ruleId,
      rule_name: h.ruleName ?? '',
      hit_count: h.hitCount,
    }));

    const db = this.clickHouseService.getDatabase();
    try {
      await this.clickHouseService.getClient().insert({
        table: `${db}.db_firewall_rule_hits`,
        values: rows,
        format: 'JSONEachRow',
        clickhouse_settings: { async_insert: 1, wait_for_async_insert: 1 },
      });
    } catch (err: any) {
      this.logger.error(`rule-hit insert failed: ${err?.message}`);
    }

    // ── 2. Update PG rule hit_count / last_hit_at ─────────────────────────────
    const ruleIds = Array.from(new Set(hits.map((h) => h.ruleId)));
    const rules = await this.ruleRepo.find({
      where: { organizationId, id: In(ruleIds) },
    });
    const ruleById = new Map(rules.map((r) => [r.id, r]));
    const touchedDevices = new Set<string>();

    for (const h of hits) {
      const rule = ruleById.get(h.ruleId);
      if (!rule) continue;
      rule.hitCount = String(h.hitCount);
      rule.lastHitAt = h.timestamp ? new Date(h.timestamp) : nowIso;
      rule.unused = h.hitCount === 0;
      touchedDevices.add(rule.deviceId);
    }

    if (rules.length) {
      try {
        await this.ruleRepo.save(rules);
      } catch (err: any) {
        this.logger.error(`rule hit_count update failed: ${err?.message}`);
      }
    }

    // ── 3. Recompute rule analytics per touched device ────────────────────────
    for (const deviceId of touchedDevices) {
      await this.ruleAnalytics.analyzeDevice(organizationId, deviceId);
    }

    return { ingested: rows.length };
  }
}
