/**
 * Cardinality — OTLP-edge budget guard (Wave 6).
 *
 * The ingest-boundary backstop for the agent-side dimension policies: it tracks a
 * bounded, rolling distinct-value estimate per org × signal and enforces the
 * configured `cardinality_budgets` limits. Soft breach → warn + profile + alert;
 * hard breach → shed new exploding values to the T5 sampled bucket (NEVER a
 * silent drop — every shed decision is recorded in `cardinality_shed_events` and
 * raises an alert).
 *
 * Security (Audy):
 *   - `organizationId` is ALWAYS the value resolved by the ingest auth guard
 *     (`req.apiKey.organizationId`), never client-supplied.
 *   - Enforcement is gated by `CARDINALITY_BUDGET_GUARD_ENABLED` (default off) so
 *     it can be rolled out safely; detection/recording is always safe (no drop).
 *   - The in-memory tracker is hard-bounded to protect the ingest process from
 *     the very explosion it is guarding against.
 */
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EventBus } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { AlertTriggeredEvent } from "@/modules/alerting/domain/events/AlertTriggered.event";
import {
  CARDINALITY_BUDGET_REPOSITORY,
  type ICardinalityBudgetRepository,
  type CardinalityBudgetRecord,
} from "../../domain/repositories/ICardinalityBudgetRepository";
import {
  evaluateBudget,
  type BudgetGuardDecision,
  type ResolvedBudget,
} from "./cardinality-budget-guard";

/** Rolling distinct-value window per (org, signal). */
const TRACKER_WINDOW_MS = 5 * 60_000;
/** Hard cap on distinct values held in memory per (org, signal) key. */
const TRACKER_MAX_VALUES = 200_000;
/** Hard cap on tracked (org, signal) keys, to bound total memory. */
const TRACKER_MAX_KEYS = 5_000;
/** Budget cache TTL. */
const BUDGET_CACHE_MS = 60_000;
/** Alert dedup cooldown per (org, signal, level). */
const ALERT_COOLDOWN_MS = 5 * 60_000;
const SAMPLED_BUCKET = "t5_sampled";

interface TrackerEntry {
  values: Set<string>;
  windowStart: number;
  overflowed: boolean;
}

interface BudgetCacheEntry {
  budgets: Map<string, CardinalityBudgetRecord>;
  expiresAt: number;
}

@Injectable()
export class CardinalityBudgetGuardService {
  private readonly logger = new Logger(CardinalityBudgetGuardService.name);
  private readonly tracker = new Map<string, TrackerEntry>();
  private readonly budgetCache = new Map<string, BudgetCacheEntry>();
  private readonly alertCooldown = new Map<string, number>();

  constructor(
    @Inject(CARDINALITY_BUDGET_REPOSITORY)
    private readonly budgetRepo: ICardinalityBudgetRepository,
    private readonly clickhouse: ClickHouseService,
    private readonly eventBus: EventBus,
    private readonly configService: ConfigService,
  ) {}

  /** Whether hard-shed enforcement is active (detection/alert always run). */
  get enforcementEnabled(): boolean {
    return (
      String(
        this.configService.get<string>("CARDINALITY_BUDGET_GUARD_ENABLED") ??
          "false",
      ).toLowerCase() === "true"
    );
  }

  private key(orgId: string, signal: string): string {
    return `${orgId}\u0000${signal}`;
  }

  /**
   * Record observed dimension values for one (org, signal) batch and return the
   * current rolling distinct estimate. Bounded — resets each window, caps values
   * and keys so the guard cannot itself be used to exhaust memory.
   */
  observe(
    organizationId: string,
    signalType: string,
    values: Iterable<string>,
  ): number {
    const key = this.key(organizationId, signalType);
    const now = Date.now();
    let entry = this.tracker.get(key);
    if (!entry || now - entry.windowStart > TRACKER_WINDOW_MS) {
      entry = { values: new Set<string>(), windowStart: now, overflowed: false };
      // Bound total keys — evict the oldest when at capacity.
      if (this.tracker.size >= TRACKER_MAX_KEYS && !this.tracker.has(key)) {
        const oldest = this.tracker.keys().next().value;
        if (oldest !== undefined) this.tracker.delete(oldest);
      }
      this.tracker.set(key, entry);
    }
    for (const v of values) {
      if (entry.values.size >= TRACKER_MAX_VALUES) {
        entry.overflowed = true;
        break;
      }
      if (v) entry.values.add(v);
    }
    return entry.values.size;
  }

  private async resolveBudget(
    organizationId: string,
    signalType: string,
  ): Promise<ResolvedBudget | null> {
    const now = Date.now();
    let cache = this.budgetCache.get(organizationId);
    if (!cache || cache.expiresAt < now) {
      const rows = await this.budgetRepo.list(organizationId);
      const map = new Map<string, CardinalityBudgetRecord>();
      for (const r of rows) map.set(r.signalType, r);
      cache = { budgets: map, expiresAt: now + BUDGET_CACHE_MS };
      this.budgetCache.set(organizationId, cache);
    }
    const row = cache.budgets.get(signalType);
    if (!row) return null;
    return {
      signalType,
      softLimit: row.softLimit,
      hardLimit: row.hardLimit,
      notifyThresholdPct: row.notifyThresholdPct,
    };
  }

  /**
   * Enforce the budget for one (org, signal) observation. Resolves the org's
   * budget, evaluates the observed cardinality, alerts on breach (deduped), and
   * records + returns a shed decision on a hard breach. Never throws — a guard
   * failure must not fail ingestion.
   */
  async enforce(
    organizationId: string,
    signalType: string,
    observedCardinality: number,
    opts: { dimension?: string; tableName?: string } = {},
  ): Promise<BudgetGuardDecision> {
    const ok: BudgetGuardDecision = {
      level: "ok",
      shed: false,
      breachedLimit: null,
      observed: observedCardinality,
      utilizationPct: null,
      reason: "no budget configured",
    };
    try {
      const budget = await this.resolveBudget(organizationId, signalType);
      if (!budget) return ok;

      const decision = evaluateBudget(budget, observedCardinality);
      if (decision.level === "ok") return decision;

      // Alert on any breach/approach (deduped by cooldown).
      this.maybeAlert(organizationId, signalType, decision);

      // Hard breach → shed to sampled bucket, disclosed (never silent). Only
      // actually flag shed when enforcement is enabled; detection still records.
      if (decision.level === "hard") {
        await this.recordShed(organizationId, signalType, decision, opts);
        return { ...decision, shed: this.enforcementEnabled };
      }
      return decision;
    } catch (error) {
      this.logger.warn(
        `Budget guard error (org=${organizationId} signal=${signalType}): ` +
          `${error instanceof Error ? error.message : String(error)}`,
      );
      return ok;
    }
  }

  private maybeAlert(
    organizationId: string,
    signalType: string,
    decision: BudgetGuardDecision,
  ): void {
    if (decision.level === "notify") return; // early warning only, no incident
    const key = `${organizationId}\u0000${signalType}\u0000${decision.level}`;
    const now = Date.now();
    const last = this.alertCooldown.get(key) ?? 0;
    if (now - last < ALERT_COOLDOWN_MS) return;
    this.alertCooldown.set(key, now);

    const severity = decision.level === "hard" ? "critical" : "warning";
    try {
      this.eventBus.publish(
        new AlertTriggeredEvent(
          `cardinality-budget:${signalType}`,
          `cardinality-budget:${organizationId}:${signalType}:${now}`,
          organizationId,
          severity,
          `Cardinality budget ${decision.level} breach — ${signalType}`,
          decision.reason,
          decision.observed,
          decision.breachedLimit ?? 0,
          {
            source: "cardinality",
            signal_type: signalType,
            budget_level: decision.level,
            sampled_bucket: decision.level === "hard" ? SAMPLED_BUCKET : "",
          },
        ),
      );
    } catch (error) {
      this.logger.warn(
        `Failed to publish budget-breach alert: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async recordShed(
    organizationId: string,
    signalType: string,
    decision: BudgetGuardDecision,
    opts: { dimension?: string; tableName?: string },
  ): Promise<void> {
    try {
      const db = this.clickhouse.getDatabase();
      await this.clickhouse.getClient().insert({
        table: `${db}.cardinality_shed_events`,
        values: [
          {
            organization_id: organizationId,
            signal_type: signalType,
            table_name: opts.tableName ?? "",
            dimension: opts.dimension ?? "",
            reason: "hard_budget",
            budget_limit: decision.breachedLimit ?? 0,
            observed_cardinality: decision.observed,
            shed_count: Math.max(
              decision.observed - (decision.breachedLimit ?? 0),
              0,
            ),
            sampled_bucket: SAMPLED_BUCKET,
          },
        ],
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.warn(
        `Failed to record shed event: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
