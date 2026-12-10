/**
 * Cardinality — read repository contract (Wave 3).
 *
 * Read-only projections over the PostgreSQL catalog (`obs_catalog_tables`,
 * `obs_catalog_columns`) joined in application code with the ClickHouse
 * time-series stores (`cardinality_profiles`, `filter_usage_stats`).
 *
 * All time-series reads are ALWAYS org-scoped: `organizationId` is resolved
 * from the caller's JWT context by the presentation layer and passed down here
 * — it is NEVER accepted from the request body/query/param. Catalog metadata
 * (table → collector capability) is platform-global (organization_id IS NULL)
 * plus any org-specific overrides.
 *
 * Field names are camelCased for the frontend. Underlying columns are
 * snake_case (PostgreSQL + ClickHouse).
 */

/** DI token for the cardinality read repository. */
export const CARDINALITY_READ_REPOSITORY = "CARDINALITY_READ_REPOSITORY";

/** Tier identifiers T1..T5 (see planning doc — key / skip-index / derived / payload / sampled). */
export type CardinalityTier = "T1" | "T2" | "T3" | "T4" | "T5";

/** Catalog metadata for one registered signal table. */
export interface CatalogTableMeta {
  tableName: string;
  signalType: string;
  collectorCapability: string;
  module: string;
  isMaterializedView: boolean;
  isPlanned: boolean;
}

/** Stat-row metrics for the Cardinality Explorer overview (backs an 8-stat row). */
export interface CardinalityOverview {
  trackedColumns: number;
  tablesTracked: number;
  capabilitiesTracked: number;
  t1Count: number;
  t2Count: number;
  t3Count: number;
  t4Count: number;
  t5Count: number;
  /** Highest observed 7d growth column (for a "top grower" callout). */
  topGrowerColumn: string;
  topGrowerTable: string;
  topGrowerGrowthPct: number;
}

/** One profiled column row (catalog tier + latest ClickHouse profile + usage). */
export interface CardinalityProfileRow {
  tableName: string;
  columnName: string;
  signalType: string;
  collectorCapability: string;
  module: string;
  tier: CardinalityTier;
  status: string;
  uniqEstimate: number;
  growthPct7d: number;
  nonNullRatio: number;
  filterQueryCount: number;
  avgSelectivityEst: number;
  p95ScanRows: number;
  /** UTC datetime string of the latest profile sample (`YYYY-MM-DD HH:MM:SS.mmm`). */
  lastProfiledAt: string;
}

/** One filter-usage row (latest interval per column, joined with capability). */
export interface FilterUsageRow {
  tableName: string;
  columnName: string;
  signalType: string;
  collectorCapability: string;
  filterQueryCount: number;
  avgSelectivityEst: number;
  p95ScanRows: number;
  /** UTC datetime string of the latest usage interval. */
  intervalStart: string;
}

/** Decision state for a recommendation (from the cardinality_changes audit log). */
export type CardinalityDecisionStatus =
  | "none"
  | "proposed"
  | "approved"
  | "rejected"
  | "applied"
  | "rolled_back";

/** Heuristic storage + scan cost estimate for a proposed tier move (Wave 4). */
export interface CardinalityCostEstimate {
  indexBytesBefore: number;
  indexBytesAfter: number;
  storageDeltaBytes: number;
  storageDeltaPct: number;
  monthlyCostDeltaUsd: number;
  scanReductionPct: number;
  direction: "increase" | "decrease" | "neutral";
  isEstimate: true;
}

/** A deterministic tier recommendation for a column (Wave 4 adds cost + hysteresis + decision). */
export interface CardinalityRecommendation {
  tableName: string;
  columnName: string;
  collectorCapability: string;
  currentTier: CardinalityTier;
  recommendedTier: CardinalityTier;
  reason: string;
  priority: "high" | "medium" | "low";
  uniqEstimate: number;
  growthPct7d: number;
  filterQueryCount: number;
  /** Wave 4: heuristic cost delta for the proposed move (null when not computed). */
  costEstimate?: CardinalityCostEstimate | null;
  /** Wave 4: hysteresis gate — true when the signal is sustained (ready to approve). */
  sustained?: boolean;
  /** Wave 4: human-facing hysteresis rationale. */
  hysteresisReason?: string;
  /** Wave 4: latest decision recorded in the audit log for this column. */
  decisionStatus?: CardinalityDecisionStatus;
  /** Wave 4: id of the latest cardinality_changes decision row (if any). */
  decisionId?: string | null;
}

/** A single profile sample point (column detail timeline). */
export interface ProfileSample {
  ts: string;
  tsMs: number;
  uniqEstimate: number;
  growthPct7d: number;
  nonNullRatio: number;
  tier: string;
}

/** A single usage sample point (column detail timeline). */
export interface UsageSample {
  intervalStart: string;
  intervalStartMs: number;
  filterQueryCount: number;
  avgSelectivityEst: number;
  p95ScanRows: number;
}

/** Column detail bundle for the right-panel/detail view. */
export interface CardinalityColumnDetail {
  tableName: string;
  columnName: string;
  signalType: string;
  collectorCapability: string;
  module: string;
  tier: CardinalityTier;
  status: string;
  latest: CardinalityProfileRow | null;
  recommendation: CardinalityRecommendation | null;
  profileHistory: ProfileSample[];
  usageHistory: UsageSample[];
}

/** Common filter for profile/usage listings. All values bound as CH/PG params. */
export interface CardinalityListFilter {
  organizationId: string;
  from?: Date;
  to?: Date;
  limit: number;
  offset: number;
  search?: string;
  capability?: string;
  signal?: string;
  tier?: string;
  table?: string;
}

export interface ICardinalityReadRepository {
  getOverview(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<CardinalityOverview>;
  listProfiles(
    filter: CardinalityListFilter,
  ): Promise<{ items: CardinalityProfileRow[]; total: number }>;
  listUsage(
    filter: CardinalityListFilter,
  ): Promise<{ items: FilterUsageRow[]; total: number }>;
  listRecommendations(
    organizationId: string,
    from: Date,
    to: Date,
    capability?: string,
  ): Promise<CardinalityRecommendation[]>;
  /** Enriched recommendation for one column (cost + hysteresis + decision), or null. */
  getRecommendationForColumn(
    organizationId: string,
    tableName: string,
    columnName: string,
    from: Date,
    to: Date,
  ): Promise<CardinalityRecommendation | null>;
  getColumnDetail(
    organizationId: string,
    tableName: string,
    columnName: string,
    from: Date,
    to: Date,
  ): Promise<CardinalityColumnDetail | null>;
}
