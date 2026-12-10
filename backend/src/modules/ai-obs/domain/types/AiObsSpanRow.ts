/**
 * AI Observability — ClickHouse row shapes.
 *
 * These interfaces mirror the `${database}.llm_spans` / `${database}.llm_traces`
 * column schema created in Wave 1 (see the `1725*` ClickHouse migrations). They
 * are the single contract shared by the OpenInference normalizer (OTLP path) and
 * the native LLM span emitter — the field names/types MUST stay aligned with the
 * migration DDL, otherwise inserts silently drop columns.
 *
 * `timestamp` is a ClickHouse DateTime64(3)-compatible string
 * (`YYYY-MM-DD HH:MM:SS.mmm`, UTC). Prompt/completion payloads are NEVER carried
 * here in raw form — only redacted, length-capped previews.
 */

/** One row in `${database}.llm_spans`. */
export interface LlmSpanRow {
  span_id: string;
  trace_id: string;
  parent_span_id: string;
  organization_id: string;
  tenant_id: string;
  span_kind: string;
  name: string;
  model_id: string;
  provider_type: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  /** Prompt tokens served from a provider prompt cache (subset of prompt_tokens). */
  prompt_cached_tokens: number;
  /** Prompt tokens attributable to audio input (subset of prompt_tokens). */
  prompt_audio_tokens: number;
  /** Completion tokens spent on model reasoning (subset of completion_tokens). */
  completion_reasoning_tokens: number;
  /** Completion tokens attributable to audio output (subset of completion_tokens). */
  completion_audio_tokens: number;
  latency_ms: number;
  status_code: string;
  error_type: string;
  cost_estimate: number;
  /** Sanitized, size-capped JSON string of recognized attributes. */
  attributes: string;
  /** Redacted + truncated preview only — never the full prompt payload. */
  prompt_summary: string;
  /** Redacted + truncated preview only — never the full completion payload. */
  completion_summary: string;
  usage_row_id: string;
  /**
   * Registered AI-agent slug this span is attributed to. Optional on the row
   * type so existing builders (OTLP normalizer, seeds) need no change — when
   * omitted the ClickHouse column DEFAULT '' applies (unattributed).
   */
  agent_slug?: string;
  timestamp: string;
}

/** One row in `${database}.llm_traces`. */
export interface LlmTraceRow {
  trace_id: string;
  organization_id: string;
  tenant_id: string;
  name: string;
  kind: string;
  status_code: string;
  latency_ms: number;
  total_tokens: number;
  input_tokens: number;
  output_tokens: number;
  span_count: number;
  cost_estimate: number;
  user_id: string;
  session_id: string;
  attributes: string;
  /** Registered AI-agent slug this trace is attributed to ('' = unattributed). */
  agent_slug?: string;
  timestamp: string;
}

/** Recognized OpenInference/GenAI span kinds. Unknown kinds normalize to LLM. */
export const OPENINFERENCE_SPAN_KINDS = [
  "LLM",
  "TOOL",
  "RETRIEVER",
  "AGENT",
  "CHAIN",
  "EMBEDDING",
  "RERANKER",
  "GUARDRAIL",
  "EVALUATOR",
] as const;

export type OpenInferenceSpanKind = (typeof OPENINFERENCE_SPAN_KINDS)[number];
