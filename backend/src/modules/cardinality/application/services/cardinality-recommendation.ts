/**
 * Cardinality — deterministic, read-only tier recommendation logic (Wave 3).
 *
 * Pure functions (no I/O) so they are trivially unit-testable and the Wave-4
 * recommendation engine can reuse them. A recommendation is ADVISORY ONLY in
 * Wave 3 — nothing is applied. It combines the two halves of every indexing
 * decision: observed cardinality class × measured filter usage (+ selectivity),
 * matching the tier model in docs/modules/planning/cardinality-observability.md.
 */

import type {
  CardinalityRecommendation,
  CardinalityTier,
} from "../../domain/repositories/ICardinalityReadRepository";

/** Cardinality-class boundaries (distinct value estimate). */
export const LOW_CARD_MAX = 1_000;
export const HIGH_CARD_MIN = 100_000;

/** Filter-usage boundaries (queries observed in the window). */
export const FREQUENTLY_FILTERED_MIN = 10;
export const COLD_MAX = 0;

/** Growth boundary (7d %) that flags an explosion candidate. */
export const EXPLOSIVE_GROWTH_PCT = 200;

export interface RecommendationInput {
  tableName: string;
  columnName: string;
  collectorCapability: string;
  currentTier: CardinalityTier;
  uniqEstimate: number;
  growthPct7d: number;
  filterQueryCount: number;
  avgSelectivityEst: number;
}

const INDEXED_TIERS: ReadonlySet<CardinalityTier> = new Set(["T2", "T3"]);

/**
 * Derive a single tier recommendation. Returns `null` when the current tier is
 * already the best fit (no action needed) — callers filter these out.
 */
export function recommendTier(
  input: RecommendationInput,
): CardinalityRecommendation | null {
  const {
    currentTier,
    uniqEstimate,
    filterQueryCount,
    growthPct7d,
  } = input;

  const isLowCard = uniqEstimate > 0 && uniqEstimate <= LOW_CARD_MAX;
  const isHighCard = uniqEstimate >= HIGH_CARD_MIN;
  const isFrequentlyFiltered = filterQueryCount >= FREQUENTLY_FILTERED_MIN;
  const isCold = filterQueryCount <= COLD_MAX;
  const isExploding = growthPct7d >= EXPLOSIVE_GROWTH_PCT;

  let recommendedTier: CardinalityTier | null = null;
  let reason = "";
  let priority: CardinalityRecommendation["priority"] = "low";

  // Explosion guard first — never index an exploding high-card column into the
  // sparse key; flag for sampling review (T5) as the last-resort backstop.
  if (isExploding && isHighCard) {
    recommendedTier = "T5";
    reason = `High-card column growing ${growthPct7d.toFixed(0)}% / 7d — review for ingestion sampling (T5) to bound cost.`;
    priority = "high";
  } else if (isLowCard && isFrequentlyFiltered && currentTier === "T4") {
    // Cheap, high-value: a set() skip-index on a low-card, frequently filtered
    // column with zero query-syntax change.
    recommendedTier = "T2";
    reason = `Low-cardinality (${uniqEstimate}) and frequently filtered (${filterQueryCount}×) — add a set() skip-index (T2).`;
    priority = "high";
  } else if (isHighCard && isFrequentlyFiltered && currentTier === "T4") {
    // High-card but hot: promote to a derived low-card facet + index (T3).
    recommendedTier = "T3";
    reason = `High-cardinality (${uniqEstimate}) but frequently filtered (${filterQueryCount}×) — derive a low-card facet + index (T3).`;
    priority = "medium";
  } else if (isCold && INDEXED_TIERS.has(currentTier)) {
    // Paying for an index nobody uses — demote to payload.
    recommendedTier = "T4";
    reason = `Indexed (${currentTier}) but not filtered in window — demote to payload (T4) to reclaim index cost.`;
    priority = "medium";
  }

  if (!recommendedTier || recommendedTier === currentTier) {
    return null;
  }

  return {
    tableName: input.tableName,
    columnName: input.columnName,
    collectorCapability: input.collectorCapability,
    currentTier,
    recommendedTier,
    reason,
    priority,
    uniqEstimate,
    growthPct7d,
    filterQueryCount,
  };
}

/** Recommendation priority ordering for stable, useful sort. */
const PRIORITY_RANK: Record<CardinalityRecommendation["priority"], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/** Sort recommendations by priority then by uniq estimate (biggest first). */
export function sortRecommendations(
  recs: CardinalityRecommendation[],
): CardinalityRecommendation[] {
  return [...recs].sort((a, b) => {
    const p = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (p !== 0) return p;
    return b.uniqEstimate - a.uniqEstimate;
  });
}
