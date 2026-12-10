/**
 * Pure evaluators for Error Tracking alert rules + the issue "substatus"
 * derivation (spec §14.2). No I/O, no framework deps — the caller supplies the
 * already-measured stats (from the ClickHouse aggregates / issue state) so these
 * functions are fully deterministic and unit-testable.
 */
import {
  ErrorAlertRule,
  RuleEvalResult,
  Comparator,
} from "./ruleTypes";

export type IssueSubstatus = "new" | "ongoing" | "escalating" | "regressed";

// ── Substatus thresholds (documented, tunable) ───────────────────────────────

/** An issue first seen within this many days is a "new" candidate. */
export const NEW_WINDOW_DAYS = 7;
/** "new" also requires low cumulative volume, to avoid labelling a storm "new". */
export const NEW_MAX_EVENTS = 50;
/**
 * "escalating" = the current window's event count is at least this multiple of
 * the trailing average of the prior windows (a sustained surge, Sentry-style).
 */
export const ESCALATING_SURGE_FACTOR = 3;
/**
 * A surge only counts as escalating on a meaningful base, so a 1→3 jitter does
 * not trip it. The current window must have at least this many events.
 */
export const ESCALATING_MIN_EVENTS = 20;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function compare(value: number, threshold: number, comparator: Comparator): boolean {
  return comparator === "gt" ? value > threshold : value >= threshold;
}

// ── Rule evaluators ───────────────────────────────────────────────────────────

/** Measured inputs for the per-issue rules. */
export interface IssueWindowStats {
  /** Events for the issue within the rule's window. */
  eventsInWindow: number;
  /** Distinct affected users for the issue within the rule's window. */
  usersInWindow: number;
}

/** Measured inputs for the per-release rule. */
export interface ReleaseStats {
  /** Issues first seen in this release. */
  newIssues: number;
}

export function evaluateFrequencyRule(
  stats: IssueWindowStats,
  rule: Pick<ErrorAlertRule, "threshold" | "comparator">,
): RuleEvalResult {
  const value = stats.eventsInWindow;
  const firing = compare(value, rule.threshold, rule.comparator);
  return {
    firing,
    value,
    threshold: rule.threshold,
    reason: firing
      ? `${value} events ${rule.comparator === "gt" ? ">" : ">="} ${rule.threshold}`
      : `${value} events below ${rule.threshold}`,
  };
}

export function evaluateUsersRule(
  stats: IssueWindowStats,
  rule: Pick<ErrorAlertRule, "threshold" | "comparator">,
): RuleEvalResult {
  const value = stats.usersInWindow;
  const firing = compare(value, rule.threshold, rule.comparator);
  return {
    firing,
    value,
    threshold: rule.threshold,
    reason: firing
      ? `${value} affected users ${rule.comparator === "gt" ? ">" : ">="} ${rule.threshold}`
      : `${value} affected users below ${rule.threshold}`,
  };
}

export function evaluateReleaseNewIssuesRule(
  stats: ReleaseStats,
  rule: Pick<ErrorAlertRule, "threshold" | "comparator">,
): RuleEvalResult {
  const value = stats.newIssues;
  const firing = compare(value, rule.threshold, rule.comparator);
  return {
    firing,
    value,
    threshold: rule.threshold,
    reason: firing
      ? `${value} new issues ${rule.comparator === "gt" ? ">" : ">="} ${rule.threshold}`
      : `${value} new issues below ${rule.threshold}`,
  };
}

// ── Substatus derivation ──────────────────────────────────────────────────────

export interface SubstatusInput {
  /** First time this issue was ever seen (ISO), or null if unknown. */
  firstSeen: string | null;
  /** True if the issue was resolved and has since been seen again. */
  resolvedThenSeen: boolean;
  /** Events in the most recent window. */
  currentWindowEvents: number;
  /** Trailing average events over the prior windows, or null if no history. */
  priorWindowsAvg: number | null;
  /** Cumulative events for the issue. */
  totalEvents: number;
  /** Evaluation time (ISO); defaults to now. Injectable for deterministic tests. */
  now?: string;
}

/**
 * Derive an issue's substatus. Priority (highest first):
 *   regressed  — explicitly reopened (resolved → seen again)
 *   escalating — a sustained surge vs the trailing average (see constants)
 *   new        — first seen within NEW_WINDOW_DAYS and still low-volume
 *   ongoing    — anything else
 */
export function deriveSubstatus(input: SubstatusInput): IssueSubstatus {
  if (input.resolvedThenSeen) return "regressed";

  // Escalating: a meaningful current window that is a large multiple of the
  // trailing average. A null average (no history at all) is treated as "new",
  // not escalating; a zero average (history exists but was quiet) with a
  // meaningful current window is a fresh surge.
  if (input.currentWindowEvents >= ESCALATING_MIN_EVENTS) {
    const avg = input.priorWindowsAvg;
    if (avg === 0) {
      return "escalating";
    }
    if (avg !== null && input.currentWindowEvents >= ESCALATING_SURGE_FACTOR * avg) {
      return "escalating";
    }
  }

  // New: recent and low-volume.
  if (input.firstSeen) {
    const nowMs = input.now ? Date.parse(input.now) : Date.now();
    const firstMs = Date.parse(input.firstSeen);
    if (!Number.isNaN(firstMs)) {
      const ageDays = (nowMs - firstMs) / MS_PER_DAY;
      if (ageDays < NEW_WINDOW_DAYS && input.totalEvents <= NEW_MAX_EVENTS) {
        return "new";
      }
    }
  }

  return "ongoing";
}
