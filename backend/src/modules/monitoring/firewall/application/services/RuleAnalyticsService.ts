import { Injectable, Logger } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { FirewallRuleEntity } from '../../infrastructure/persistence/entities/FirewallRule.entity';
import { RuleShadowedDetectedEvent } from '../../domain/events';

const ANY_TOKENS = new Set(['any', '*', '0.0.0.0/0', '::/0', 'all']);

function isAny(value: string): boolean {
  return ANY_TOKENS.has((value || '').trim().toLowerCase());
}

interface RuleFlags {
  unused: boolean;
  permissive: boolean;
  duplicate: boolean;
  shadowed: boolean;
  shadowedBy: string | null;
}

/**
 * Computes firewall rule-hygiene flags (unused / permissive / duplicate /
 * shadowed) for a device's ordered rule set, persists any changes, and emits
 * `RuleShadowedDetectedEvent` for newly-shadowed rules.
 *
 * - unused: hit_count == 0
 * - permissive: source AND destination AND service all 'any' AND action=allow
 * - duplicate: same (source, destination, service, action) tuple as another rule
 * - shadowed: an EARLIER rule (lower seq) is a superset on source/dest/service
 *   with the SAME action, so this rule can never match (O(n^2) per device).
 */
@Injectable()
export class RuleAnalyticsService {
  private readonly logger = new Logger(RuleAnalyticsService.name);

  constructor(
    @InjectRepository(FirewallRuleEntity)
    private readonly ruleRepo: Repository<FirewallRuleEntity>,
    private readonly eventBus: EventBus,
  ) {}

  /** Pure flag computation over an ordered (by seq) rule list. */
  computeFlags(rules: FirewallRuleEntity[]): Map<string, RuleFlags> {
    const ordered = [...rules].sort((a, b) => a.seq - b.seq);
    const flags = new Map<string, RuleFlags>();

    // duplicate detection by tuple
    const tupleFirstSeen = new Map<string, string>();
    const duplicateIds = new Set<string>();
    for (const r of ordered) {
      const tuple = `${r.source}|${r.destination}|${r.service}|${r.action}`.toLowerCase();
      if (tupleFirstSeen.has(tuple)) {
        duplicateIds.add(r.id);
        duplicateIds.add(tupleFirstSeen.get(tuple)!);
      } else {
        tupleFirstSeen.set(tuple, r.id);
      }
    }

    for (let i = 0; i < ordered.length; i++) {
      const r = ordered[i];
      const unused = Number(r.hitCount ?? 0) === 0;
      const permissive =
        isAny(r.source) &&
        isAny(r.destination) &&
        isAny(r.service) &&
        r.action === 'allow';

      // shadowed: an earlier rule with same action is a superset
      let shadowedBy: string | null = null;
      for (let j = 0; j < i; j++) {
        const e = ordered[j];
        if (e.action !== r.action) continue;
        const supSource = isAny(e.source) || e.source.toLowerCase() === r.source.toLowerCase();
        const supDest =
          isAny(e.destination) || e.destination.toLowerCase() === r.destination.toLowerCase();
        const supService =
          isAny(e.service) || e.service.toLowerCase() === r.service.toLowerCase();
        if (supSource && supDest && supService) {
          shadowedBy = e.id;
          break;
        }
      }

      flags.set(r.id, {
        unused,
        permissive,
        duplicate: duplicateIds.has(r.id),
        shadowed: shadowedBy !== null,
        shadowedBy,
      });
    }

    return flags;
  }

  /**
   * Load the device's rules, recompute flags, persist changes, and emit shadow
   * events for rules that newly became shadowed. Returns the refreshed rules.
   */
  async analyzeDevice(
    organizationId: string,
    deviceId: string,
  ): Promise<FirewallRuleEntity[]> {
    const rules = await this.ruleRepo.find({
      where: { organizationId, deviceId },
      order: { seq: 'ASC' },
    });
    if (!rules.length) return rules;

    const flags = this.computeFlags(rules);
    const nameById = new Map(rules.map((r) => [r.id, r.ruleName]));
    const changed: FirewallRuleEntity[] = [];
    const newlyShadowed: FirewallRuleEntity[] = [];

    for (const r of rules) {
      const f = flags.get(r.id);
      if (!f) continue;
      const wasShadowed = r.shadowed;
      if (
        r.unused !== f.unused ||
        r.permissive !== f.permissive ||
        r.duplicate !== f.duplicate ||
        r.shadowed !== f.shadowed ||
        (r.shadowedBy ?? null) !== f.shadowedBy
      ) {
        r.unused = f.unused;
        r.permissive = f.permissive;
        r.duplicate = f.duplicate;
        r.shadowed = f.shadowed;
        r.shadowedBy = f.shadowedBy ?? undefined;
        changed.push(r);
        if (!wasShadowed && f.shadowed) newlyShadowed.push(r);
      }
    }

    if (changed.length) {
      try {
        await this.ruleRepo.save(changed);
      } catch (err: any) {
        this.logger.error(`rule-analytics persist failed: ${err?.message}`);
      }
    }

    for (const r of newlyShadowed) {
      if (!r.shadowedBy) continue;
      this.eventBus.publish(
        new RuleShadowedDetectedEvent(
          organizationId,
          deviceId,
          r.id,
          r.ruleName,
          r.shadowedBy,
          nameById.get(r.shadowedBy) ?? '',
        ),
      );
    }

    return rules;
  }
}
