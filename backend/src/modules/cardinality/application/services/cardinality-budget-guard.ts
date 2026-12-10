/**
 * Cardinality — pure budget-guard decision (Wave 6).
 *
 * The OTLP-edge budget guard's decision logic, kept pure and unit-testable: it
 * takes a resolved budget (soft/hard limits + notify threshold) and an observed
 * cardinality for one org × signal and returns the enforcement decision. NO I/O,
 * NO org resolution here — the caller passes the ALREADY-resolved org budget
 * (org is never client-supplied; see CardinalityBudgetGuardService).
 *
 * Semantics (planning doc, pillar 6):
 *   - soft breach (observed ≥ soft_limit) → WARN + profile (flag, keep ingesting)
 *   - hard breach (observed ≥ hard_limit) → SHED new exploding values to the T5
 *     sampled bucket (NEVER a silent drop — the caller records what was sampled)
 *   - notify threshold (observed ≥ soft_limit × notify_pct%) → early warning
 */

/** Enforcement level for one org × signal cardinality observation. */
export type BudgetGuardLevel = "ok" | "notify" | "soft" | "hard";

/** Resolved budget for one org × signal (limits already looked up, org-scoped). */
export interface ResolvedBudget {
  signalType: string;
  /** Soft limit (warn + profile). null → no soft limit configured. */
  softLimit: number | null;
  /** Hard limit (shed to T5 sampled). null → no hard limit configured. */
  hardLimit: number | null;
  /** Notify threshold as a percentage of the soft limit (default 80). */
  notifyThresholdPct: number;
}

/** Outcome of evaluating one observation against a resolved budget. */
export interface BudgetGuardDecision {
  level: BudgetGuardLevel;
  /** True when new exploding values must be shed to the T5 sampled bucket. */
  shed: boolean;
  /** The limit that was breached (or approached), for disclosure/logging. */
  breachedLimit: number | null;
  observed: number;
  /** How far over the applicable limit (>1.0 = over), null when no limit set. */
  utilizationPct: number | null;
  reason: string;
}

const DEFAULT_NOTIFY_PCT = 80;

/** Clamp a percentage into a sane 1..100 range (defaults on bad input). */
function safeNotifyPct(pct: number | null | undefined): number {
  if (pct == null || !Number.isFinite(pct)) return DEFAULT_NOTIFY_PCT;
  if (pct < 1) return 1;
  if (pct > 100) return 100;
  return pct;
}

/**
 * Evaluate an observed cardinality against a resolved org × signal budget.
 * Pure — deterministic, no side effects. Shedding is signalled here but the
 * ACTUAL sampling + disclosure happens in the stateful guard service.
 */
export function evaluateBudget(
  budget: ResolvedBudget,
  observed: number,
): BudgetGuardDecision {
  const obs = Number.isFinite(observed) && observed > 0 ? observed : 0;
  const soft = budget.softLimit != null && budget.softLimit > 0 ? budget.softLimit : null;
  const hard = budget.hardLimit != null && budget.hardLimit > 0 ? budget.hardLimit : null;
  const notifyPct = safeNotifyPct(budget.notifyThresholdPct);

  // Hard breach first — the strongest action (shed to sampled bucket).
  if (hard != null && obs >= hard) {
    return {
      level: "hard",
      shed: true,
      breachedLimit: hard,
      observed: obs,
      utilizationPct: obs / hard,
      reason: `Observed cardinality ${obs} reached hard limit ${hard} for ${budget.signalType} — shedding new values to the T5 sampled bucket`,
    };
  }

  // Soft breach — warn + profile, keep ingesting fully.
  if (soft != null && obs >= soft) {
    return {
      level: "soft",
      shed: false,
      breachedLimit: soft,
      observed: obs,
      utilizationPct: obs / soft,
      reason: `Observed cardinality ${obs} reached soft limit ${soft} for ${budget.signalType} — warning and profiling`,
    };
  }

  // Notify threshold — early warning before the soft limit.
  if (soft != null && obs >= (soft * notifyPct) / 100) {
    return {
      level: "notify",
      shed: false,
      breachedLimit: soft,
      observed: obs,
      utilizationPct: obs / soft,
      reason: `Observed cardinality ${obs} reached ${notifyPct}% of soft limit ${soft} for ${budget.signalType}`,
    };
  }

  return {
    level: "ok",
    shed: false,
    breachedLimit: null,
    observed: obs,
    utilizationPct: soft != null ? obs / soft : null,
    reason: "within budget",
  };
}
