/**
 * Cardinality — deterministic cost estimator (Wave 4).
 *
 * Pure functions (no I/O) that estimate the storage + scan cost delta of a
 * proposed tier move, so every recommendation and every approve/audit entry can
 * ship with a before/after estimate (planning doc pillar 4 "Cost guardrails" —
 * pre-DDL estimate; the ±20% accuracy target is validated against real
 * before/after in Wave 5's guarded automation).
 *
 * We do NOT have live `system.parts_columns` byte counts here, so this is a
 * transparent, documented HEURISTIC keyed on the observed distinct-value
 * estimate (`uniqEstimate`) and measured selectivity — the two signals the
 * profiler + miner already give us. It is labelled an estimate everywhere it
 * surfaces; the exact byte delta is measured at apply time in Wave 5.
 *
 * Model (per column, relative index overhead in bytes):
 *   T1 key        — participates in the ORDER BY sort key: marginal overhead.
 *   T2 skip-index — a `set()` skip index: ~8 B per distinct value.
 *   T3 derived    — a derived low-card facet column + its index: base + ~12 B/val.
 *   T4 payload    — stored only, no index: zero index overhead.
 *   T5 sampled    — ingest-sampled: index overhead of the sampled bucket only.
 */

import type { CardinalityTier } from "../../domain/repositories/ICardinalityReadRepository";

/** $/GB-month blended storage price used to translate a byte delta to a cost delta. */
export const USD_PER_GB_MONTH = 0.023;

/** Fixed base cost (bytes) of introducing a derived facet column for T3. */
export const DERIVED_FACET_BASE_BYTES = 50 * 1024;

/** Per-distinct-value index byte weight by tier. */
const TIER_BYTES_PER_VALUE: Record<CardinalityTier, number> = {
  T1: 2,
  T2: 8,
  T3: 12,
  T4: 0,
  T5: 1,
};

/** Fixed base cost (bytes) by tier (on top of the per-value weight). */
const TIER_BASE_BYTES: Record<CardinalityTier, number> = {
  T1: 0,
  T2: 0,
  T3: DERIVED_FACET_BASE_BYTES,
  T4: 0,
  T5: 0,
};

/** Tiers that carry a scan-pruning index. */
const INDEXED_TIERS: ReadonlySet<CardinalityTier> = new Set(["T1", "T2", "T3"]);

export type CostDirection = "increase" | "decrease" | "neutral";

/** A transparent, heuristic cost estimate for one tier move. */
export interface CardinalityCostEstimate {
  /** Estimated index overhead (bytes) at the current tier. */
  indexBytesBefore: number;
  /** Estimated index overhead (bytes) at the recommended tier. */
  indexBytesAfter: number;
  /** after − before (bytes); negative = reclaimed storage. */
  storageDeltaBytes: number;
  /** Percent change vs. before (0 when before is 0 and after > 0 → 100). */
  storageDeltaPct: number;
  /** Blended monthly $ delta for the storage change (2 dp). */
  monthlyCostDeltaUsd: number;
  /**
   * Estimated p95 scan-rows reduction (%). Positive when the move adds a
   * pruning index on a selective column; negative when it removes one.
   */
  scanReductionPct: number;
  /** Human-facing direction of the storage cost change. */
  direction: CostDirection;
  /** Always true — this is a heuristic estimate, not a measured value. */
  isEstimate: true;
}

/** Estimated index overhead (bytes) for a tier + distinct-value estimate. */
function tierIndexBytes(tier: CardinalityTier, uniqEstimate: number): number {
  const uniq = Math.max(0, uniqEstimate);
  return TIER_BASE_BYTES[tier] + uniq * TIER_BYTES_PER_VALUE[tier];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface CostEstimateInput {
  currentTier: CardinalityTier;
  recommendedTier: CardinalityTier;
  uniqEstimate: number;
  avgSelectivityEst: number;
}

/**
 * Estimate the storage + scan cost delta of moving a column from its current
 * tier to the recommended tier. Deterministic and side-effect free.
 */
export function estimateCost(input: CostEstimateInput): CardinalityCostEstimate {
  const { currentTier, recommendedTier, uniqEstimate, avgSelectivityEst } =
    input;

  const before = tierIndexBytes(currentTier, uniqEstimate);
  const after = tierIndexBytes(recommendedTier, uniqEstimate);
  const deltaBytes = after - before;

  const storageDeltaPct =
    before > 0
      ? round2((deltaBytes / before) * 100)
      : after > 0
        ? 100
        : 0;

  const monthlyCostDeltaUsd = round2(
    (deltaBytes / 1_000_000_000) * USD_PER_GB_MONTH,
  );

  // Scan reduction: a selective column gains the most from a pruning index.
  // selectivity = results / scanned, so (1 - selectivity) approximates the
  // fraction of rows a well-placed index can skip. Cap at 95% to stay honest.
  const selectivity = Math.min(Math.max(avgSelectivityEst, 0), 1);
  const addsIndex =
    INDEXED_TIERS.has(recommendedTier) && !INDEXED_TIERS.has(currentTier);
  const removesIndex =
    INDEXED_TIERS.has(currentTier) && !INDEXED_TIERS.has(recommendedTier);
  let scanReductionPct = 0;
  if (addsIndex) {
    scanReductionPct = round2(Math.min((1 - selectivity) * 80, 95));
  } else if (removesIndex) {
    scanReductionPct = round2(-Math.min((1 - selectivity) * 80, 95));
  }

  const direction: CostDirection =
    deltaBytes > 0 ? "increase" : deltaBytes < 0 ? "decrease" : "neutral";

  return {
    indexBytesBefore: Math.round(before),
    indexBytesAfter: Math.round(after),
    storageDeltaBytes: Math.round(deltaBytes),
    storageDeltaPct,
    monthlyCostDeltaUsd,
    scanReductionPct,
    direction,
    isEstimate: true,
  };
}
