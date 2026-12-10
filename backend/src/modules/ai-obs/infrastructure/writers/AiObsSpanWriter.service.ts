import { Injectable, Logger, Optional } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { DataMaskingService } from "@/modules/data-masking/infrastructure/services/DataMasking.service";
import { LlmSpanRow, LlmTraceRow } from "../../domain/types/AiObsSpanRow";
import { MAX_SUMMARY_CHARS } from "../../application/services/OpenInferenceNormalizer.service";

/**
 * Hard cap on the raw prompt/completion length accepted BEFORE masking. Bounds
 * the work the data-masking pass does and guards ClickHouse row size against an
 * oversized caller payload (up to `max_tokens` × token size). The persisted
 * preview is further truncated to MAX_SUMMARY_CHARS. ~64 KB.
 */
const MAX_RAW_INPUT_CHARS = 64 * 1024;

/** Input for a native (first-party) LLM chat/insight span emit. */
export interface NativeSpanInput {
  organizationId: string;
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  spanKind?: string; // LLM | AGENT | CHAIN | TOOL ...
  modelId: string;
  providerType: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  /** Prompt tokens served from a provider prompt cache (subset of promptTokens). */
  promptCachedTokens?: number;
  /** Prompt tokens attributable to audio input (subset of promptTokens). */
  promptAudioTokens?: number;
  /** Completion tokens spent on model reasoning (subset of completionTokens). */
  completionReasoningTokens?: number;
  /** Completion tokens attributable to audio output (subset of completionTokens). */
  completionAudioTokens?: number;
  latencyMs: number;
  isError?: boolean;
  errorType?: string;
  costEstimate?: number;
  /** Raw prompt text — redacted + truncated before persistence. */
  promptRaw?: string;
  /** Raw completion text — redacted + truncated before persistence. */
  completionRaw?: string;
  userId?: string;
  sessionId?: string;
  /** Reference into the `llm_usage` accounting ledger (avoids double counting). */
  usageRowId?: string;
  /**
   * Registered AI-agent slug to attribute this span/trace to (PG
   * `aiobs_registered_agents.slug`). Omit/blank = unattributed. Drives the
   * per-agent trend panel on `/signals/ai-obs/agents`.
   */
  agentSlug?: string;
  /** Optional explicit timestamp; defaults to now (UTC). */
  timestamp?: Date;
}

/**
 * AiObsSpanWriter
 *
 * Persists normalized LLM spans/traces into ClickHouse `llm_spans` / `llm_traces`.
 * Two entry points:
 *   - `writeNormalized(...)` — from the OTLP OpenInference normalizer.
 *   - `emitChatCompletion(...)` — native first-party emit from the LLM module.
 *
 * HARD REQUIREMENTS honored here:
 *   - PII: prompt/completion are passed through the data-masking rules AND
 *     truncated to a bounded preview; full raw payloads are NEVER persisted.
 *   - Failure isolation: all writes are best-effort. A masking or ClickHouse
 *     failure is logged (winston) and swallowed — it must NEVER break the OTLP
 *     ingest response or the chat/insight request.
 *   - Multi-tenancy: `organization_id` always comes from the caller's resolved
 *     context, never from span attributes / request body.
 */
@Injectable()
export class AiObsSpanWriter {
  private readonly logger = new Logger(AiObsSpanWriter.name);

  constructor(
    private readonly clickhouse: ClickHouseService,
    @Optional() private readonly dataMasking?: DataMaskingService,
  ) {}

  /**
   * Persist spans/traces produced by the OpenInference normalizer. `prompt_summary`
   * / `completion_summary` arrive RAW and are redacted here before insert.
   * Best-effort: never throws.
   */
  async writeNormalized(
    spans: LlmSpanRow[],
    traces: LlmTraceRow[],
    organizationId: string,
  ): Promise<void> {
    if (!spans.length) return;
    try {
      const redactedSpans: LlmSpanRow[] = [];
      for (const span of spans) {
        redactedSpans.push({
          ...span,
          prompt_summary: await this.redact(span.prompt_summary, organizationId),
          completion_summary: await this.redact(
            span.completion_summary,
            organizationId,
          ),
        });
      }
      await this.insert("llm_spans", redactedSpans);
      if (traces.length) await this.insert("llm_traces", traces);
    } catch (err) {
      this.logger.error(
        `writeNormalized failed (org ${organizationId}): ${(err as Error).message}`,
      );
    }
  }

  /**
   * Emit a single native LLM span + its trace for a first-party chat/insight
   * completion. Best-effort: never throws — a span-emit failure must not fail
   * the chat request.
   */
  async emitChatCompletion(input: NativeSpanInput): Promise<void> {
    try {
      const ts = this.toClickHouseTs(input.timestamp ?? new Date());
      const spanKind = (input.spanKind ?? "LLM").toUpperCase();
      const statusCode = input.isError ? "error" : "ok";

      const span: LlmSpanRow = {
        span_id: input.spanId,
        trace_id: input.traceId,
        parent_span_id: input.parentSpanId ?? "",
        organization_id: input.organizationId,
        tenant_id: "",
        span_kind: spanKind,
        name: (input.name || "chat-completion").slice(0, 256),
        model_id: (input.modelId || "").slice(0, 128),
        provider_type: (input.providerType || "").slice(0, 64),
        prompt_tokens: this.nonNeg(input.promptTokens),
        completion_tokens: this.nonNeg(input.completionTokens),
        total_tokens: this.nonNeg(input.totalTokens),
        prompt_cached_tokens: this.nonNeg(input.promptCachedTokens),
        prompt_audio_tokens: this.nonNeg(input.promptAudioTokens),
        completion_reasoning_tokens: this.nonNeg(input.completionReasoningTokens),
        completion_audio_tokens: this.nonNeg(input.completionAudioTokens),
        latency_ms: this.nonNeg(input.latencyMs),
        status_code: statusCode,
        error_type: input.isError ? (input.errorType ?? "error").slice(0, 128) : "",
        cost_estimate: this.nonNeg(input.costEstimate ?? 0),
        attributes: "{}",
        prompt_summary: await this.redact(input.promptRaw ?? "", input.organizationId),
        completion_summary: await this.redact(
          input.completionRaw ?? "",
          input.organizationId,
        ),
        usage_row_id: input.usageRowId ?? "",
        agent_slug: (input.agentSlug ?? "").slice(0, 128),
        timestamp: ts,
      };

      const trace: LlmTraceRow = {
        trace_id: input.traceId,
        organization_id: input.organizationId,
        tenant_id: "",
        name: span.name,
        kind: spanKind === "AGENT" ? "agent" : "chain",
        status_code: statusCode,
        latency_ms: span.latency_ms,
        total_tokens: span.total_tokens,
        input_tokens: span.prompt_tokens,
        output_tokens: span.completion_tokens,
        span_count: 1,
        cost_estimate: span.cost_estimate,
        user_id: (input.userId ?? "").slice(0, 128),
        session_id: (input.sessionId ?? "").slice(0, 128),
        attributes: "{}",
        agent_slug: (input.agentSlug ?? "").slice(0, 128),
        timestamp: ts,
      };

      await this.insert("llm_spans", [span]);
      await this.insert("llm_traces", [trace]);
    } catch (err) {
      this.logger.error(
        `emitChatCompletion failed (org ${input.organizationId}): ${(err as Error).message}`,
      );
    }
  }

  // ── helpers ────────────────────────────────────────────────────────────

  private async insert<T>(table: string, rows: T[]): Promise<void> {
    if (!rows.length) return;
    await this.clickhouse.getClient().insert({
      table: this.clickhouse.qualifyTable(table),
      values: rows,
      format: "JSONEachRow",
    });
  }

  /**
   * Redact a raw prompt/completion into a bounded preview: apply org masking
   * rules (if the data-masking module is loaded), then truncate. This is the
   * ONLY form in which prompt/completion content is persisted in Wave 2.
   */
  private async redact(raw: string, organizationId: string): Promise<string> {
    if (!raw) return "";
    // Hard-cap the raw input BEFORE masking so an oversized payload can neither
    // exhaust CPU in the masker nor bloat the ClickHouse row.
    let text =
      raw.length > MAX_RAW_INPUT_CHARS ? raw.slice(0, MAX_RAW_INPUT_CHARS) : raw;
    if (this.dataMasking) {
      text = await this.dataMasking.maskText(text, organizationId);
    }
    return text.length > MAX_SUMMARY_CHARS
      ? `${text.slice(0, MAX_SUMMARY_CHARS)}…`
      : text;
  }

  private nonNeg(v: number | undefined): number {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }

  /** Format a Date as a ClickHouse DateTime64(3)-compatible UTC string. */
  private toClickHouseTs(d: Date): string {
    const p = (n: number, len = 2) => String(n).padStart(len, "0");
    return (
      `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ` +
      `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}.` +
      `${p(d.getUTCMilliseconds(), 3)}`
    );
  }
}
