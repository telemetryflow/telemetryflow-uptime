/**
 * AI Observability — read repository contract (Wave 3).
 *
 * Read-only projections over the ClickHouse `llm_traces` / `llm_spans` tables
 * created in Wave 1. All methods are ALWAYS org-scoped: `organizationId` is
 * resolved from the caller's JWT context by the presentation layer and passed
 * down here — it is NEVER accepted from the request body/query/param.
 *
 * Field names are camelCased for the frontend (APM-parity UI). The underlying
 * ClickHouse columns are snake_case (see `AiObsSpanRow`).
 */

/** DI token for the AI-Obs read repository. */
export const AI_OBS_READ_REPOSITORY = "AI_OBS_READ_REPOSITORY";

/** Stat-row metrics for the AI-Obs overview (backs a 4-or-8 TfoStatCard row). */
export interface AiObsOverview {
  traceCount: number;
  spanCount: number;
  /** Fraction 0..1 of spans with status_code = 'error'. */
  errorRate: number;
  /** 95th percentile span latency in milliseconds. */
  p95LatencyMs: number;
  totalTokens: number;
  totalCost: number;
  modelCount: number;
}

/** One AI trace (agent run / conversation / chain). */
export interface LlmTrace {
  traceId: string;
  name: string;
  kind: string;
  statusCode: string;
  latencyMs: number;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  spanCount: number;
  costEstimate: number;
  userId: string;
  sessionId: string;
  /** UTC datetime string (`YYYY-MM-DD HH:MM:SS.mmm`). */
  timestamp: string;
  /**
   * Dominant (most-frequent) model across the trace's spans, aggregated from
   * `llm_spans` (`llm_traces` itself has no model column). Empty when unknown.
   */
  model: string;
  /** Distinct non-empty model ids seen across the trace's spans. */
  models: string[];
  /** Count of spans with `status_code = 'error'` in the trace. */
  errorCount: number;
}

/** One span within a trace (LLM / TOOL / RETRIEVER / AGENT / CHAIN / ...). */
export interface LlmSpan {
  spanId: string;
  parentSpanId: string;
  traceId: string;
  name: string;
  spanKind: string;
  modelId: string;
  providerType: string;
  latencyMs: number;
  /** UTC datetime string (`YYYY-MM-DD HH:MM:SS.mmm`). */
  timestamp: string;
  /** UTC epoch milliseconds — for client-side flamegraph/waterfall ordering. */
  timestampMs: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  statusCode: string;
  errorType: string;
  costEstimate: number;
  promptSummary: string;
  completionSummary: string;
  /** Sanitized attributes as a JSON string (parse client-side). */
  attributes: string;
}

/** Time window + filters for a traces listing. All values are bound as CH params. */
export interface ListLlmTracesFilter {
  organizationId: string;
  from?: Date;
  to?: Date;
  limit: number;
  offset: number;
  search?: string;
  status?: string;
  model?: string;
}

export interface IAiObsReadRepository {
  getOverview(organizationId: string, from: Date, to: Date): Promise<AiObsOverview>;
  listTraces(
    filter: ListLlmTracesFilter,
  ): Promise<{ items: LlmTrace[]; total: number }>;
  getTraceById(
    traceId: string,
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<LlmTrace | null>;
  getTraceSpans(
    traceId: string,
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<LlmSpan[]>;
}
