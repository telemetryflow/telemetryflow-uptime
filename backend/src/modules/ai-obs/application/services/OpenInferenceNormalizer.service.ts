import { Injectable } from "@nestjs/common";
import {
  LlmSpanRow,
  LlmTraceRow,
  OPENINFERENCE_SPAN_KINDS,
  OpenInferenceSpanKind,
} from "../../domain/types/AiObsSpanRow";

/**
 * Minimal, already-flattened span shape consumed by the normalizer. This is a
 * subset of the telemetry `TraceRecord` produced on the OTLP path — decoupling
 * ai-obs from the telemetry module's concrete types (no cross-module import).
 *
 * SECURITY: every field here originates from UNTRUSTED OTLP span input. The
 * normalizer never trusts an `organization_id` carried inside span attributes —
 * the caller passes the org resolved from the authenticated ingest context.
 */
export interface NormalizerInputSpan {
  trace_id: string;
  span_id: string;
  parent_span_id?: string;
  span_name?: string;
  /** OTLP status: UNSET | OK | ERROR (or any string). */
  status_code?: string;
  status_message?: string;
  duration_ns?: number;
  span_attributes?: Record<string, string>;
  resource_attributes?: Record<string, string>;
  /** CH DateTime64-compatible timestamp string produced by the OTLP path. */
  timestamp?: string | Date;
}

const MAX_ATTRIBUTES_JSON = 8_192; // cap serialized attributes (cardinality/size guard)
const MAX_SUMMARY_CHARS = 500; // redacted preview cap

/** Attribute keys whose values are raw prompt/completion payloads. */
const PROMPT_KEYS = [
  "input.value",
  "gen_ai.prompt",
  "llm.input_messages",
  "llm.prompt",
  "llm.prompts",
];
const COMPLETION_KEYS = [
  "output.value",
  "gen_ai.completion",
  "llm.output_messages",
  "llm.completion",
  "llm.completions",
];

/**
 * OpenInferenceNormalizer
 *
 * Detects OpenInference / OTel GenAI semantic-convention span attributes on the
 * OTLP trace path and maps matching spans into `llm_spans` rows (+ aggregated
 * `llm_traces` rows). Non-LLM spans are ignored here (they continue through the
 * generic traces store untouched).
 *
 * The normalizer is PURE (no I/O). Redaction of prompt/completion previews and
 * persistence are the writer's responsibility — this class only extracts + maps,
 * leaving raw prompt/completion text in the returned rows' summary fields so the
 * writer can mask them before insert.
 */
@Injectable()
export class OpenInferenceNormalizer {
  /**
   * @returns spans + aggregated traces. `prompt_summary`/`completion_summary`
   * hold the RAW extracted text at this stage — the writer masks/truncates them
   * before persistence.
   */
  normalize(
    inputs: NormalizerInputSpan[],
    organizationId: string,
  ): { spans: LlmSpanRow[]; traces: LlmTraceRow[] } {
    const spans: LlmSpanRow[] = [];
    for (const input of inputs) {
      if (!this.isAiSpan(input.span_attributes)) continue;
      spans.push(this.toSpanRow(input, organizationId));
    }
    if (spans.length === 0) return { spans: [], traces: [] };
    return { spans, traces: this.aggregateTraces(spans, organizationId) };
  }

  /** True when the span carries any OpenInference / GenAI attribute group. */
  isAiSpan(attrs: Record<string, string>): boolean {
    if (!attrs) return false;
    if (attrs["openinference.span.kind"]) return true;
    for (const key of Object.keys(attrs)) {
      if (
        key.startsWith("llm.") ||
        key.startsWith("gen_ai.") ||
        key.startsWith("openinference.") ||
        key.startsWith("retrieval.") ||
        key.startsWith("reranker.") ||
        key.startsWith("embedding.") ||
        key === "input.value" ||
        key === "output.value" ||
        key === "tool.name"
      ) {
        return true;
      }
    }
    return false;
  }

  private toSpanRow(
    input: NormalizerInputSpan,
    organizationId: string,
  ): LlmSpanRow {
    const a = input.span_attributes || {};

    const promptTokens = this.num(
      a["llm.token_count.prompt"] ??
        a["gen_ai.usage.input_tokens"] ??
        a["gen_ai.usage.prompt_tokens"],
    );
    const completionTokens = this.num(
      a["llm.token_count.completion"] ??
        a["gen_ai.usage.output_tokens"] ??
        a["gen_ai.usage.completion_tokens"],
    );
    const totalTokens =
      this.num(a["llm.token_count.total"] ?? a["gen_ai.usage.total_tokens"]) ||
      promptTokens + completionTokens;

    // Fine-grained token accounting (input/cache/audio · output/reasoning/audio).
    // OpenInference and OTel GenAI expose these under a few key spellings; all
    // default to 0 when the producer does not emit a usage detail.
    const promptCachedTokens = this.num(
      a["gen_ai.usage.cache_read_input_tokens"] ??
        a["gen_ai.usage.cached_tokens"] ??
        a["llm.token_count.prompt_details.cache_read"] ??
        a["llm.token_count.prompt_details.cached"],
    );
    const promptAudioTokens = this.num(
      a["gen_ai.usage.input_audio_tokens"] ??
        a["llm.token_count.prompt_details.audio"],
    );
    const completionReasoningTokens = this.num(
      a["gen_ai.usage.reasoning_tokens"] ??
        a["gen_ai.usage.output_reasoning_tokens"] ??
        a["llm.token_count.completion_details.reasoning"],
    );
    const completionAudioTokens = this.num(
      a["gen_ai.usage.output_audio_tokens"] ??
        a["llm.token_count.completion_details.audio"],
    );

    const promptRaw = this.firstOf(a, PROMPT_KEYS);
    const completionRaw = this.firstOf(a, COMPLETION_KEYS);

    return {
      span_id: this.str(input.span_id),
      trace_id: this.str(input.trace_id),
      parent_span_id: this.str(input.parent_span_id),
      organization_id: organizationId, // from ingest context, NEVER from attrs
      tenant_id: "",
      span_kind: this.mapKind(a),
      name: this.str(input.span_name).slice(0, 256),
      model_id: this.str(
        a["llm.model_name"] ??
          a["gen_ai.request.model"] ??
          a["gen_ai.response.model"] ??
          a["llm.model"],
      ).slice(0, 128),
      provider_type: this.str(
        a["gen_ai.system"] ?? a["llm.provider"] ?? a["llm.system"],
      ).slice(0, 64),
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      total_tokens: totalTokens,
      prompt_cached_tokens: promptCachedTokens,
      prompt_audio_tokens: promptAudioTokens,
      completion_reasoning_tokens: completionReasoningTokens,
      completion_audio_tokens: completionAudioTokens,
      latency_ms: this.durationMs(input.duration_ns),
      status_code: this.mapStatus(input.status_code),
      error_type:
        this.mapStatus(input.status_code) === "error"
          ? this.str(a["exception.type"] ?? input.status_message).slice(0, 128)
          : "",
      cost_estimate: this.num(
        a["llm.cost.total"] ?? a["gen_ai.usage.cost"] ?? a["llm.cost"],
      ),
      attributes: this.sanitizeAttributes(a),
      // RAW here — writer redacts before persistence.
      prompt_summary: promptRaw,
      completion_summary: completionRaw,
      usage_row_id: this.str(a["llm.usage_row_id"]),
      timestamp: this.normalizeTs(input.timestamp),
    };
  }

  /** Accepts the OTLP path's CH string ts, or a Date, and returns a CH string. */
  private normalizeTs(ts: string | Date | undefined): string {
    if (!ts) return this.formatTs(new Date());
    if (ts instanceof Date) return this.formatTs(ts);
    return ts;
  }

  private formatTs(d: Date): string {
    const p = (n: number, len = 2) => String(n).padStart(len, "0");
    return (
      `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ` +
      `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}.` +
      `${p(d.getUTCMilliseconds(), 3)}`
    );
  }

  private aggregateTraces(
    spans: LlmSpanRow[],
    organizationId: string,
  ): LlmTraceRow[] {
    const byTrace = new Map<string, LlmSpanRow[]>();
    for (const s of spans) {
      const list = byTrace.get(s.trace_id) ?? [];
      list.push(s);
      byTrace.set(s.trace_id, list);
    }

    const traces: LlmTraceRow[] = [];
    for (const [traceId, group] of byTrace) {
      const root = group.find((s) => !s.parent_span_id) ?? group[0];
      const anyError = group.some((s) => s.status_code === "error");
      traces.push({
        trace_id: traceId,
        organization_id: organizationId,
        tenant_id: "",
        name: root.name || "llm-trace",
        kind: root.span_kind === "AGENT" ? "agent" : "chain",
        status_code: anyError ? "error" : "ok",
        latency_ms: group.reduce((m, s) => Math.max(m, s.latency_ms), 0),
        total_tokens: group.reduce((s, r) => s + r.total_tokens, 0),
        input_tokens: group.reduce((s, r) => s + r.prompt_tokens, 0),
        output_tokens: group.reduce((s, r) => s + r.completion_tokens, 0),
        span_count: group.length,
        cost_estimate: group.reduce((s, r) => s + r.cost_estimate, 0),
        user_id: "",
        session_id: "",
        attributes: "",
        timestamp: group.reduce(
          (min, s) => (s.timestamp < min ? s.timestamp : min),
          group[0].timestamp,
        ),
      });
    }
    return traces;
  }

  // ── helpers ────────────────────────────────────────────────────────────

  private mapKind(a: Record<string, string>): OpenInferenceSpanKind {
    const raw = (a["openinference.span.kind"] ?? "").toUpperCase();
    if ((OPENINFERENCE_SPAN_KINDS as readonly string[]).includes(raw)) {
      return raw as OpenInferenceSpanKind;
    }
    if (Object.keys(a).some((k) => k.startsWith("retrieval."))) return "RETRIEVER";
    if (Object.keys(a).some((k) => k.startsWith("reranker."))) return "RERANKER";
    if (Object.keys(a).some((k) => k.startsWith("embedding."))) return "EMBEDDING";
    if (a["tool.name"]) return "TOOL";
    return "LLM";
  }

  private mapStatus(code: string | undefined): "ok" | "error" {
    return (code || "").toUpperCase() === "ERROR" ? "error" : "ok";
  }

  private durationMs(ns: number | undefined): number {
    const n = Number(ns);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.round((n / 1_000_000) * 1000) / 1000;
  }

  private firstOf(a: Record<string, string>, keys: string[]): string {
    for (const k of keys) {
      const v = a[k];
      if (typeof v === "string" && v.length > 0) return v;
    }
    return "";
  }

  private num(v: unknown): number {
    if (v === undefined || v === null || v === "") return 0;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }

  private str(v: unknown): string {
    return typeof v === "string" ? v : v == null ? "" : String(v);
  }

  /**
   * Serialize recognized attributes to a size-capped JSON string. Raw
   * prompt/completion payload keys are DROPPED (they only ever appear as
   * redacted previews). Untrusted values are JSON-encoded (no SQL interpolation
   * — the CH client serializes via JSONEachRow), so injection is not possible;
   * the cap defends against cardinality/size blow-up.
   */
  private sanitizeAttributes(a: Record<string, string>): string {
    const drop = new Set([...PROMPT_KEYS, ...COMPLETION_KEYS]);
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(a)) {
      if (drop.has(k)) continue;
      // Never surface a client-supplied org/tenant id as a trusted attribute.
      if (k === "organization_id" || k === "tenant_id") continue;
      out[k] = typeof v === "string" ? v.slice(0, 1024) : String(v);
    }
    let json = "{}";
    try {
      json = JSON.stringify(out);
    } catch {
      json = "{}";
    }
    return json.length > MAX_ATTRIBUTES_JSON
      ? json.slice(0, MAX_ATTRIBUTES_JSON)
      : json;
  }
}

export { MAX_SUMMARY_CHARS };
