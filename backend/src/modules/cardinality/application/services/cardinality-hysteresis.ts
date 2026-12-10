/**
 * Cardinality — hysteresis / anti-flap gate (Wave 4).
 *
 * Pure functions (no I/O). A raw tier recommendation is derived from the LATEST
 * profile snapshot (see cardinality-recommendation.ts). Acting on a single
 * sample makes the policy engine "flap" — promoting then demoting a column as a
 * noisy metric crosses a boundary. Hysteresis requires the signal to be
 * SUSTAINED before a recommendation is presented as actionable:
 *
 *   1. Enough samples in the window (`sampleCount >= MIN_SUSTAINED_SAMPLES`).
 *   2. The distinct-value signal is stable enough — coefficient of variation
 *      (stddev / mean) below `MAX_STABLE_CV` — so we are not reacting to a
 *      transient spike. (Explosion → T5 recommendations are EXEMPT: volatility
 *      is precisely the signal there, so an unstable series still counts.)
 *   3. A cooldown has elapsed since the last tier change
 *      (`now - lastTierChange >= COOLDOWN_DAYS`) so we never re-recommend a move
 *      immediately after one was applied.
 *
 * Non-sustained recommendations are still surfaced (so operators see the
 * candidate) but flagged `sustained: false` with a reason, and the UI/approve
 * workflow treats only sustained ones as ready to approve.
 */

import type { CardinalityTier } from "../../domain/repositories/ICardinalityReadRepository";

/** Minimum profile samples in the window before a move is considered sustained. */
export const MIN_SUSTAINED_SAMPLES = 3;

/** Maximum coefficient of variation of uniq_estimate for a "stable" signal. */
export const MAX_STABLE_CV = 0.5;

/** Cooldown (days) after a tier change before another change may be recommended. */
export const COOLDOWN_DAYS = 7;

const DAY_MS = 24 * 3_600_000;

/** Per-column stability aggregates over the window (from ClickHouse). */
export interface ProfileStability {
  sampleCount: number;
  avgUniq: number;
  stddevUniq: number;
}

export interface HysteresisInput {
  recommendedTier: CardinalityTier;
  stability: ProfileStability | null;
  /** ISO/CH datetime string of the last tier change, or null if never changed. */
  lastTierChange: string | null;
  /** Evaluation "now" (injectable for tests). Defaults to Date.now(). */
  now?: number;
}

export interface HysteresisResult {
  sustained: boolean;
  reason: string;
}

/** Coefficient of variation (stddev / mean); 0 when mean is 0. */
function coefficientOfVariation(stability: ProfileStability): number {
  if (stability.avgUniq <= 0) return 0;
  return stability.stddevUniq / stability.avgUniq;
}

function parseMs(value: string | null): number | null {
  if (!value) return null;
  // CH datetimes come as "YYYY-MM-DD HH:MM:SS(.mmm)" — normalise to ISO UTC.
  const iso = value.includes("T") ? value : value.replace(" ", "T") + "Z";
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Decide whether a raw recommendation is a SUSTAINED signal that should be
 * presented as actionable. Deterministic and side-effect free.
 */
export function evaluateHysteresis(input: HysteresisInput): HysteresisResult {
  const now = input.now ?? Date.now();
  const isExplosion = input.recommendedTier === "T5";

  // Cooldown: never re-recommend right after a change landed.
  const lastMs = parseMs(input.lastTierChange);
  if (lastMs != null && now - lastMs < COOLDOWN_DAYS * DAY_MS) {
    const daysAgo = Math.floor((now - lastMs) / DAY_MS);
    return {
      sustained: false,
      reason: `In cooldown — tier changed ${daysAgo}d ago (< ${COOLDOWN_DAYS}d).`,
    };
  }

  const stability = input.stability;
  if (!stability || stability.sampleCount < MIN_SUSTAINED_SAMPLES) {
    return {
      sustained: false,
      reason: `Only ${stability?.sampleCount ?? 0} sample(s) — need ${MIN_SUSTAINED_SAMPLES} to confirm.`,
    };
  }

  // Explosion candidates are exempt from the stability check — a volatile,
  // exploding series is exactly what T5 sampling is meant to catch.
  if (isExplosion) {
    return {
      sustained: true,
      reason: `Sustained over ${stability.sampleCount} samples (explosion signal).`,
    };
  }

  const cv = coefficientOfVariation(stability);
  if (cv > MAX_STABLE_CV) {
    return {
      sustained: false,
      reason: `Signal unstable (CV ${cv.toFixed(2)} > ${MAX_STABLE_CV}) — awaiting a steady trend.`,
    };
  }

  return {
    sustained: true,
    reason: `Sustained over ${stability.sampleCount} samples (CV ${cv.toFixed(2)}).`,
  };
}
