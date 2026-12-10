/**
 * AI Observability — LLM Metrics Dashboard read contract.
 *
 * Aggregate, org-scoped metrics computed over the ClickHouse `llm_traces` /
 * `llm_spans` stores (plus `llm_eval_scores` and the PostgreSQL
 * `aiobs_annotations` table for annotation-score panels). Feeds the LLM Metrics
 * Dashboard: traffic, latency, cost, token, span/tool activity, token-detail,
 * annotation-score, attribute-cardinality (cost-driver) and anomaly panels.
 *
 * `organizationId` is ALWAYS the resolved JWT-context org — NEVER a client value.
 * Field names are camelCased for the frontend; underlying columns are snake_case.
 */

/** DI token for the AI-Obs metrics read repository. */
export const AI_OBS_METRICS_REPOSITORY = "AI_OBS_METRICS_REPOSITORY";

/** A bucketed time window + granularity for a timeseries query. */
export interface MetricsWindow {
  organizationId: string;
  from: Date;
  to: Date;
  /** Bucket width in seconds (validated integer, clamped to [10, 86400]). */
  intervalSec: number;
  /**
   * Optional registered AI-agent slug. When set, the timeseries is scoped to
   * spans/traces attributed to that agent (`agent_slug` column); omitted = the
   * whole organization.
   */
  agentSlug?: string;
}

/**
 * One time bucket carrying every timeseries panel value (panels 1,2,3,6,9-12).
 * Buckets are dense over the requested window; empty buckets read 0.
 */
export interface AiObsTimeseriesBucket {
  /** Bucket start as UTC epoch milliseconds. */
  ts: number;
  /** Panel 1 — traces started in the bucket. */
  traceCount: number;
  /** Panel 2 — trace latency percentiles (ms). */
  latencyP50: number;
  latencyP90: number;
  latencyP95: number;
  latencyP99: number;
  /** Panel 3 — LLM cost (USD) in the bucket. */
  costUsd: number;
  /** Panel 6 — prompt vs completion token usage. */
  promptTokens: number;
  completionTokens: number;
  /** Panel 9/10 — LLM span counts + errored LLM spans. */
  llmSpanCount: number;
  llmErrorCount: number;
  /** Panel 11/12 — tool span counts + errored tool spans. */
  toolSpanCount: number;
  toolErrorCount: number;
}

/** Per-model usage aggregate (panels 4 + 5). */
export interface ModelUsage {
  modelId: string;
  provider: string;
  costUsd: number;
  totalTokens: number;
  spanCount: number;
}

/** Top-models breakdown — same rows sorted two ways (panels 4 + 5). */
export interface AiObsModelBreakdown {
  byCost: ModelUsage[];
  byTokens: ModelUsage[];
}

/** Prompt token detail breakdown (panel 7). */
export interface PromptTokenDetails {
  total: number;
  cached: number;
  audio: number;
  /** total - cached - audio, floored at 0. */
  uncached: number;
}

/** Completion token detail breakdown (panel 8). */
export interface CompletionTokenDetails {
  total: number;
  reasoning: number;
  audio: number;
  /** total - reasoning - audio, floored at 0. */
  text: number;
}

/** Token-detail panels (7 + 8) over the window. */
export interface AiObsTokenDetails {
  prompt: PromptTokenDetails;
  completion: CompletionTokenDetails;
}

/** One annotation-score group (by annotation/evaluator name). */
export interface AnnotationScoreGroup {
  name: string;
  avgScore: number;
  count: number;
}

/** Annotation-score panels (13 span · 14 trace · 15 session) + eval scores. */
export interface AiObsAnnotationScores {
  /** Panel 13 — avg span annotation scores by annotation name. */
  span: AnnotationScoreGroup[];
  /** Panel 14 — avg trace annotation scores by annotation name. */
  trace: AnnotationScoreGroup[];
  /** Panel 15 — avg session annotation scores by annotation name. */
  session: AnnotationScoreGroup[];
  /** Automated eval scores by evaluator (from llm_eval_scores). */
  evalScores: AnnotationScoreGroup[];
}

/** One LLM-span attribute's cardinality + cost-driver signal (Cardinality bridge). */
export interface AttributeCardinality {
  columnName: string;
  tier: string;
  uniqEstimate: number;
  growthPct7d: number;
  filterQueryCount: number;
  p95ScanRows: number;
  /** Heuristic cost-driver score = uniqEstimate * max(p95ScanRows, 1). */
  costDriverScore: number;
  /** Bucketed cost signal derived from cardinality + scan footprint. */
  costTier: "high" | "medium" | "low";
  /** True when the profiler has an actual profile for this column. */
  profiled: boolean;
}

/**
 * AI-Obs ↔ Cardinality integration panel: which LLM-span dimensions are the
 * high-cardinality cost drivers (beyond-baseline differentiator).
 */
export interface AiObsAttributeCardinality {
  tableName: string;
  attributes: AttributeCardinality[];
  totalUniqEstimate: number;
  /** True when at least one attribute has a real profiler profile. */
  hasProfileData: boolean;
}

/** One per-model cost/latency anomaly signal vs the prior equal window. */
export interface ModelAnomaly {
  modelId: string;
  metric: "cost" | "latency";
  currentMean: number;
  priorMean: number;
  /** Percentage change vs prior window mean. */
  pctChange: number;
  /** Z-score of current mean against the prior window bucket distribution. */
  zScore: number;
  isAnomaly: boolean;
}

/** Cost/latency anomaly panel (beyond-baseline differentiator). */
export interface AiObsAnomalies {
  anomalies: ModelAnomaly[];
  /** Prior comparison window bounds (UTC epoch ms). */
  priorFrom: number;
  priorTo: number;
}

export interface IAiObsMetricsRepository {
  getTimeseries(window: MetricsWindow): Promise<AiObsTimeseriesBucket[]>;
  getModelBreakdown(
    organizationId: string,
    from: Date,
    to: Date,
    limit: number,
  ): Promise<AiObsModelBreakdown>;
  getTokenDetails(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<AiObsTokenDetails>;
  getAnnotationScores(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<AiObsAnnotationScores>;
  getAttributeCardinality(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<AiObsAttributeCardinality>;
  getAnomalies(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<AiObsAnomalies>;
}
