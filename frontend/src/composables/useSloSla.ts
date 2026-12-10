/**
 * useSloSla — reusable, framework-of-SIN-agnostic SLO/SLA derivation.
 *
 * Turns REAL Service Level Indicators (availability / error rate / latency /
 * request rate) into SLO attainment, error-budget, burn-rate, and an SLA
 * compliance verdict. It is fully self-contained: it takes plain SLI numbers
 * (nullable — never fabricated) plus a set of REFERENCE objectives and computes
 * everything client-side. No SIN, API, or store coupling — any surface with
 * SLIs can reuse it.
 *
 * IMPORTANT (honesty): this platform has NO per-service SLO/SLA target config
 * source (verified). The objectives passed here are therefore REFERENCE targets
 * (defaults), explicitly labeled as such by consumers — never presented as a
 * configured per-service SLO. When `available` is false the verdict is
 * `unknown` and budget/burn are null (nothing invented).
 */

import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from "vue";

/** Real SLIs for a service. Any field is null when the underlying data is absent. */
export interface SloSlaInputs {
  /** Whether real RED/SLI data is available at all. */
  available: boolean;
  /** Error rate over the window (%). */
  errorRate: number | null;
  /** Request rate (req/s). */
  requestRate: number | null;
  /** p50 latency (ms). */
  p50: number | null;
  /** p99 latency (ms). */
  p99: number | null;
}

/** Reference objectives (defaults) — NOT a configured per-service SLO. */
export interface SloReferenceTargets {
  /** Availability objective (%), e.g. 99.9. */
  availabilityTarget: number;
  /** p99 latency objective (ms), e.g. 300. */
  latencyP99TargetMs: number;
  /** Evaluation window (days), e.g. 30. */
  windowDays: number;
}

export type SloComplianceStatus = "met" | "at-risk" | "breached" | "unknown";

export interface SloSlaResult {
  /** True when real SLIs back the computation. */
  hasData: boolean;
  /** Measured availability SLI (%) = 100 - errorRate, null when absent. */
  availabilitySli: number | null;
  /** Allowed error budget for the window (%) = 100 - availabilityTarget. */
  allowedErrorPct: number;
  /** Fraction of the error budget consumed (0..∞), null when no data. */
  budgetConsumedRatio: number | null;
  /** Error budget remaining, clamped 0–100 (for a meter), null when no data. */
  errorBudgetRemainingPct: number | null;
  /** Burn rate = budget consumed ratio (1 = burning exactly at budget). */
  burnRate: number | null;
  /** Whether the p99 latency objective is breached (null when p99 absent). */
  latencyBreached: boolean | null;
  /** Overall SLA compliance verdict against the reference objectives. */
  status: SloComplianceStatus;
}

/** Reference (default) objectives — labeled by consumers as "no SLO configured". */
export const DEFAULT_SLO_REFERENCE: SloReferenceTargets = {
  availabilityTarget: 99.9,
  latencyP99TargetMs: 300,
  windowDays: 30,
};

/** Budget consumed at/over this fraction (but under 1) counts as at-risk. */
const AT_RISK_CONSUMED_RATIO = 0.75;

const round = (v: number, dp = 2): number => {
  const f = 10 ** dp;
  return Math.round(v * f) / f;
};
const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, v));

/** Pure computation — the reusable core (no reactivity). */
export function computeSloSla(
  inputs: SloSlaInputs,
  targets: SloReferenceTargets = DEFAULT_SLO_REFERENCE,
): SloSlaResult {
  const allowedErrorPct = round(Math.max(0, 100 - targets.availabilityTarget), 4);
  const hasData = inputs.available && inputs.errorRate !== null;

  if (!hasData) {
    return {
      hasData: false,
      availabilitySli: null,
      allowedErrorPct,
      budgetConsumedRatio: null,
      errorBudgetRemainingPct: null,
      burnRate: null,
      latencyBreached: inputs.p99 === null ? null : inputs.p99 > targets.latencyP99TargetMs,
      status: "unknown",
    };
  }

  const errorRate = inputs.errorRate as number;
  const availabilitySli = round(100 - errorRate);

  let budgetConsumedRatio: number;
  if (allowedErrorPct > 0) {
    budgetConsumedRatio = errorRate / allowedErrorPct;
  } else {
    budgetConsumedRatio = errorRate > 0 ? Number.POSITIVE_INFINITY : 0;
  }
  const budgetConsumedRounded = Number.isFinite(budgetConsumedRatio)
    ? round(budgetConsumedRatio)
    : budgetConsumedRatio;

  const errorBudgetRemainingPct = Number.isFinite(budgetConsumedRatio)
    ? round(clamp((1 - budgetConsumedRatio) * 100, 0, 100))
    : 0;

  const burnRate = budgetConsumedRounded;
  const latencyBreached =
    inputs.p99 === null ? null : inputs.p99 > targets.latencyP99TargetMs;

  let status: SloComplianceStatus;
  if (budgetConsumedRatio >= 1 || latencyBreached === true) {
    status = "breached";
  } else if (budgetConsumedRatio >= AT_RISK_CONSUMED_RATIO) {
    status = "at-risk";
  } else {
    status = "met";
  }

  return {
    hasData: true,
    availabilitySli,
    allowedErrorPct,
    budgetConsumedRatio: budgetConsumedRounded,
    errorBudgetRemainingPct,
    burnRate,
    latencyBreached,
    status,
  };
}

/** Reactive wrapper — pass a ref/getter of inputs (and optionally targets). */
export function useSloSla(
  inputs: MaybeRefOrGetter<SloSlaInputs>,
  targets?: MaybeRefOrGetter<SloReferenceTargets>,
): ComputedRef<SloSlaResult> {
  return computed(() =>
    computeSloSla(
      toValue(inputs),
      targets ? toValue(targets) : DEFAULT_SLO_REFERENCE,
    ),
  );
}
