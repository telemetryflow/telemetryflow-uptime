/**
 * AI-Observability API client (LLM traces / spans / overview).
 *
 * Mirrors api/traces.ts: endpoint constants + typed client + a `config.useMock`
 * branch that returns realistic LLM traces & spans so the UI renders end-to-end
 * before the backend `/api/v2/ai-obs` surface has data.
 *
 * Backend contract (built by a parallel agent):
 *  - GET /api/v2/ai-obs/overview?from&to           → AiObsOverview
 *  - GET /api/v2/ai-obs/traces?from&to&limit&…      → { data: LlmTrace[], meta }
 *  - GET /api/v2/ai-obs/traces/:traceId             → LlmTrace
 *  - GET /api/v2/ai-obs/traces/:traceId/spans       → LlmSpan[]
 *
 * The flamegraph + stack-profile timeseries are built CLIENT-SIDE from the
 * spans array (see useAiObsFlame.ts), exactly like APM traces.
 */
import { collectorClient } from "./collector";
import { config } from "@/config";
import type { Span, SpanKind, SpanStatusCode } from "@/types";

// ── Endpoints ────────────────────────────────────────────────────────────────
export const AI_OBS_ENDPOINTS = {
  OVERVIEW: "/api/v2/ai-obs/overview",
  TRACES: "/api/v2/ai-obs/traces",
  TRACE: (traceId: string) => `/api/v2/ai-obs/traces/${traceId}`,
  TRACE_SPANS: (traceId: string) => `/api/v2/ai-obs/traces/${traceId}/spans`,
} as const;

// ── Types ─────────────────────────────────────────────────────────────────────
export interface AiObsOverview {
  traceCount: number;
  spanCount: number;
  errorRate: number; // 0..1
  p95LatencyMs: number;
  totalTokens: number;
  totalCost: number;
  modelCount: number;
}

export interface LlmTrace {
  traceId: string;
  rootModel: string;
  rootOperation: string;
  startTime: number; // ms epoch
  durationMs: number;
  spanCount: number;
  errorCount: number;
  models: string[];
  totalTokens: number;
  totalCost: number;
  status: SpanStatusCode;
}

export interface LlmSpan {
  span_id: string;
  parent_span_id?: string;
  name: string;
  span_kind: string;
  model_id: string;
  provider_type: string;
  latency_ms: number;
  timestamp: string | number; // ISO-8601 or ms epoch
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  status_code: string;
  error_type?: string;
  cost_estimate: number;
  prompt_summary?: string;
  completion_summary?: string;
  attributes?: Record<string, string | number | boolean>;
}

// ── Backend response shapes (camelCase — the REAL `/api/v2/ai-obs` payloads) ────
// These mirror the NestJS DTOs (AiObs.response.ts) exactly. They are the ADAPTER
// INPUT only — the exported LlmTrace/LlmSpan above stay the frontend-internal
// shape the views + flamegraph consume. Kept separate so the two never drift.
interface BackendLlmTrace {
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
  timestamp: string; // UTC datetime string
  model: string; // dominant model (enriched from spans)
  models: string[]; // distinct models (enriched from spans)
  errorCount: number; // error-span count (enriched from spans)
}

interface BackendLlmSpan {
  spanId: string;
  parentSpanId: string;
  traceId: string;
  name: string;
  spanKind: string;
  modelId: string;
  providerType: string;
  latencyMs: number;
  timestamp: string; // UTC datetime string
  timestampMs: number; // UTC epoch ms
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  statusCode: string;
  errorType: string;
  costEstimate: number;
  promptSummary: string;
  completionSummary: string;
  attributes: string; // JSON string
}

function isErrorStatus(code?: string): boolean {
  const c = String(code ?? "").toLowerCase();
  return c === "error" || c === "status_code_error";
}

/** Parse the backend `attributes` JSON string into a flat primitive record. */
function parseAttrs(raw?: string): Record<string, string | number | boolean> | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, string | number | boolean>;
    }
  } catch {
    /* malformed attributes → drop rather than break the flamegraph */
  }
  return undefined;
}

/** Adapt a backend camelCase span → the frontend-internal (snake_case) LlmSpan. */
function adaptSpan(b: BackendLlmSpan): LlmSpan {
  return {
    span_id: b.spanId,
    parent_span_id: b.parentSpanId || undefined,
    name: b.name,
    span_kind: b.spanKind,
    model_id: b.modelId,
    provider_type: b.providerType,
    latency_ms: Number(b.latencyMs) || 0,
    timestamp: b.timestampMs ?? b.timestamp,
    prompt_tokens: Number(b.promptTokens) || 0,
    completion_tokens: Number(b.completionTokens) || 0,
    total_tokens: Number(b.totalTokens) || 0,
    status_code: b.statusCode,
    error_type: b.errorType || undefined,
    cost_estimate: Number(b.costEstimate) || 0,
    prompt_summary: b.promptSummary || undefined,
    completion_summary: b.completionSummary || undefined,
    attributes: parseAttrs(b.attributes),
  };
}

/** Adapt a backend camelCase trace → the frontend-internal LlmTrace. */
function adaptTrace(b: BackendLlmTrace): LlmTrace {
  return {
    traceId: b.traceId,
    rootModel: b.model || "—",
    rootOperation: b.name,
    startTime: toMs(b.timestamp),
    durationMs: Number(b.latencyMs) || 0,
    spanCount: Number(b.spanCount) || 0,
    errorCount: Number(b.errorCount) || 0,
    models: Array.isArray(b.models) ? b.models : [],
    totalTokens: Number(b.totalTokens) || 0,
    totalCost: Number(b.costEstimate) || 0,
    status: (isErrorStatus(b.statusCode) ? "error" : "ok") as SpanStatusCode,
  };
}

export interface LlmTraceQuery {
  from?: number;
  to?: number;
  limit?: number;
  offset?: number;
  search?: string;
  status?: string;
  model?: string;
}

export interface LlmTraceListResult {
  data: LlmTrace[];
  meta: { total: number; page: number; limit: number };
}

// ── Span → frontend Span mapper (feeds the shared flamegraph) ──────────────────
function toMs(ts: string | number): number {
  if (typeof ts === "number") return ts > 1e15 ? Math.round(ts / 1e6) : ts;
  const s = String(ts);
  const norm = s.replace(" ", "T") + (s.includes("Z") || s.includes("+") ? "" : "Z");
  const n = new Date(norm).getTime();
  return Number.isFinite(n) ? n : 0;
}

/** Convert an LLM span into the generic `Span` shape the flamegraph consumes. */
export function llmSpanToSpan(s: LlmSpan, traceId: string): Span {
  const start = toMs(s.timestamp);
  const dur = Number(s.latency_ms) || 0;
  const service = s.model_id || s.provider_type || s.name || "llm";
  return {
    traceId,
    spanId: s.span_id,
    parentSpanId: s.parent_span_id || undefined,
    name: s.name || "span",
    kind: (s.span_kind || "internal").toLowerCase() as SpanKind,
    startTime: start,
    endTime: start + dur,
    duration: dur,
    status: {
      code: (s.status_code || "unset").toLowerCase() as SpanStatusCode,
      message: s.error_type,
    },
    attributes: {
      "llm.model": s.model_id,
      "llm.provider": s.provider_type,
      "llm.prompt_tokens": s.prompt_tokens,
      "llm.completion_tokens": s.completion_tokens,
      "llm.total_tokens": s.total_tokens,
      "llm.cost_estimate": s.cost_estimate,
      ...(s.prompt_summary ? { "llm.prompt": s.prompt_summary } : {}),
      ...(s.completion_summary ? { "llm.completion": s.completion_summary } : {}),
      ...(s.attributes ?? {}),
    },
    events: [],
    links: [],
    resource: { "service.name": service },
    serviceName: service,
  };
}

// ── Mock data (realistic multi-model LLM traces) ───────────────────────────────
// Models + operations mirror the backend demo seed (seed-ai-obs-demo-ch.ts) so
// the mock (useMock) and the live-seeded backend show the SAME catalog:
//   models:     claude-opus-4-8, claude-sonnet-4-5, gpt-4o, gpt-4o-mini
//   operations: chat.completion, rag.query, vector.search, summarize.doc, …
const MOCK_MODELS = [
  { model: "claude-opus-4-8", provider: "anthropic" },
  { model: "claude-sonnet-4-5", provider: "anthropic" },
  { model: "gpt-4o", provider: "openai" },
  { model: "gpt-4o-mini", provider: "openai" },
];
const MOCK_OPERATIONS = [
  "agent.run",
  "chat.completion",
  "rag.query",
  "vector.search",
  "summarize.doc",
  "tool.call",
];

function seededRand(seed: number): () => number {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    return x / 0x7fffffff;
  };
}

/** Build a realistic nested LLM span tree for one trace. */
function mockSpansForTrace(traceId: string, baseStart: number, seed: number): LlmSpan[] {
  const rnd = seededRand(seed);
  const spans: LlmSpan[] = [];
  const rootModel = MOCK_MODELS[Math.floor(rnd() * MOCK_MODELS.length)];
  const rootDur = 800 + Math.floor(rnd() * 4200);

  const rootId = `${traceId}-root`;
  spans.push({
    span_id: rootId,
    name: "agent.run",
    span_kind: "server",
    model_id: rootModel.model,
    provider_type: rootModel.provider,
    latency_ms: rootDur,
    timestamp: baseStart,
    prompt_tokens: 0,
    completion_tokens: 0,
    total_tokens: 0,
    status_code: "ok",
    cost_estimate: 0,
    prompt_summary: "Orchestrate multi-step agent workflow",
  });

  // 2–4 child steps under the root.
  const steps = 2 + Math.floor(rnd() * 3);
  let cursor = baseStart + 20;
  for (let i = 0; i < steps; i += 1) {
    const m = MOCK_MODELS[Math.floor(rnd() * MOCK_MODELS.length)];
    const op = MOCK_OPERATIONS[1 + Math.floor(rnd() * (MOCK_OPERATIONS.length - 1))];
    const dur = 120 + Math.floor(rnd() * Math.max(200, rootDur / steps));
    const isErr = rnd() < 0.08;
    const promptT = 200 + Math.floor(rnd() * 3000);
    // Embedding / retrieval ops emit no completion tokens.
    const completionT =
      op === "vector.search" || op === "rag.query" ? 0 : 80 + Math.floor(rnd() * 1200);
    const stepId = `${traceId}-s${i}`;
    spans.push({
      span_id: stepId,
      parent_span_id: rootId,
      name: op,
      span_kind: "client",
      model_id: m.model,
      provider_type: m.provider,
      latency_ms: dur,
      timestamp: cursor,
      prompt_tokens: promptT,
      completion_tokens: completionT,
      total_tokens: promptT + completionT,
      status_code: isErr ? "error" : "ok",
      error_type: isErr ? "rate_limit_error" : undefined,
      cost_estimate: Number((((promptT + completionT) / 1000) * 0.015).toFixed(4)),
      prompt_summary: `Step ${i + 1} prompt to ${m.model}`,
      completion_summary: isErr ? undefined : `Response from ${m.model}`,
    });

    // Optional nested tool call under a chat-completion step.
    if (op === "chat.completion" && rnd() < 0.5) {
      const toolDur = 40 + Math.floor(rnd() * 180);
      spans.push({
        span_id: `${traceId}-t${i}`,
        parent_span_id: stepId,
        name: "tool.call",
        span_kind: "internal",
        model_id: m.model,
        provider_type: m.provider,
        latency_ms: toolDur,
        timestamp: cursor + 20,
        prompt_tokens: 0,
        completion_tokens: 0,
        total_tokens: 0,
        status_code: "ok",
        cost_estimate: 0,
        prompt_summary: "Function/tool invocation",
      });
    }
    cursor += dur + 15;
  }

  return spans;
}

// Spread trace start times across the last ~24h with a realistic diurnal volume
// curve (busier during the working day + a recent-activity bump, quiet
// overnight) so the Trace-Volume chart renders a real distribution across the
// default 24h window instead of a single right-edge sliver.
const MOCK_WINDOW_HOURS = 24;
const HOUR_MS = 60 * 60 * 1000;
function mockStartTimes(count: number, now: number): number[] {
  const rnd = seededRand(1337);
  // Weight per "hours ago" bucket: h=0 is the oldest (24h ago), h=23 the newest.
  const weights: number[] = [];
  for (let h = 0; h < MOCK_WINDOW_HOURS; h += 1) {
    const diurnal = 0.5 + 0.5 * Math.sin((h / MOCK_WINDOW_HOURS) * Math.PI * 2 - Math.PI / 2);
    const recentBump = h >= MOCK_WINDOW_HOURS - 4 ? 0.6 : 0;
    weights.push(0.25 + diurnal + recentBump);
  }
  const total = weights.reduce((a, b) => a + b, 0);
  const times: number[] = [];
  for (let h = 0; h < MOCK_WINDOW_HOURS && times.length < count; h += 1) {
    const share = Math.round((weights[h] / total) * count);
    // Keep a small margin inside the window (start 5s in, end 30s before now)
    // so a 24h selection always contains every generated trace.
    const hourStart = now - (MOCK_WINDOW_HOURS - h) * HOUR_MS + 5000;
    for (let k = 0; k < share && times.length < count; k += 1) {
      times.push(hourStart + Math.floor(rnd() * (HOUR_MS - 35000)));
    }
  }
  while (times.length < count) {
    times.push(now - 30000 - Math.floor(rnd() * 2 * HOUR_MS));
  }
  return times.sort((a, b) => a - b);
}

function mockTrace(index: number, start: number): { trace: LlmTrace; spans: LlmSpan[] } {
  const traceId = `llm-trace-${start.toString(36)}-${index}`;
  const spans = mockSpansForTrace(traceId, start, index + 1);
  const models = [...new Set(spans.map((s) => s.model_id))];
  const errorCount = spans.filter((s) => s.status_code === "error").length;
  const totalTokens = spans.reduce((a, s) => a + s.total_tokens, 0);
  const totalCost = Number(spans.reduce((a, s) => a + s.cost_estimate, 0).toFixed(4));
  const minStart = Math.min(...spans.map((s) => toMs(s.timestamp)));
  const maxEnd = Math.max(...spans.map((s) => toMs(s.timestamp) + s.latency_ms));
  const trace: LlmTrace = {
    traceId,
    rootModel: spans[0].model_id,
    rootOperation: spans[0].name,
    startTime: minStart,
    durationMs: maxEnd - minStart,
    spanCount: spans.length,
    errorCount,
    models,
    totalTokens,
    totalCost,
    status: errorCount > 0 ? "error" : "ok",
  };
  return { trace, spans };
}

const MOCK_TRACE_COUNT = 120;
function mockDataset(count = MOCK_TRACE_COUNT): {
  traces: LlmTrace[];
  spansByTrace: Map<string, LlmSpan[]>;
} {
  const now = Date.now();
  const starts = mockStartTimes(count, now);
  const traces: LlmTrace[] = [];
  const spansByTrace = new Map<string, LlmSpan[]>();
  starts.forEach((start, i) => {
    const { trace, spans } = mockTrace(i, start);
    traces.push(trace);
    spansByTrace.set(trace.traceId, spans);
  });
  // Newest-first for the list/table (chart buckets by time independently).
  traces.sort((a, b) => b.startTime - a.startTime);
  return { traces, spansByTrace };
}

/** Filter the memoized traces to the requested [from,to] window (epoch ms). */
function tracesInWindow(traces: LlmTrace[], from?: number, to?: number): LlmTrace[] {
  if (typeof from !== "number" && typeof to !== "number") return traces;
  const lo = typeof from === "number" ? from : -Infinity;
  const hi = typeof to === "number" ? to : Infinity;
  return traces.filter((t) => t.startTime >= lo && t.startTime <= hi);
}

// Memoize the mock dataset so list → detail → spans stay consistent.
let _mock: ReturnType<typeof mockDataset> | null = null;
function mock() {
  if (!_mock) _mock = mockDataset();
  return _mock;
}

/**
 * Serialize an epoch-ms value to the ISO-8601 string the AI-Obs query DTOs
 * require (`@IsDateString`). Sending raw epoch-ms is rejected by validation
 * (HTTP 400), which silently empties the traces list / overview.
 */
function isoParam(ms?: number): string | null {
  if (typeof ms !== "number" || !Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

/** Build a `?from=&to=` (ISO-8601) query string for a trace/span window. */
function windowQs(window?: { from?: number; to?: number }): string {
  if (!window) return "";
  const params = new URLSearchParams();
  const from = isoParam(window.from);
  const to = isoParam(window.to);
  if (from) params.append("from", from);
  if (to) params.append("to", to);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

// ── Client ─────────────────────────────────────────────────────────────────────
export const aiObsApi = {
  async getOverview(from?: number, to?: number): Promise<AiObsOverview> {
    if (config.useMock) {
      const { traces: all, spansByTrace } = mock();
      const traces = tracesInWindow(all, from, to);
      const allSpans = traces.flatMap((t) => spansByTrace.get(t.traceId) ?? []);
      const latencies = allSpans.map((s) => s.latency_ms).sort((a, b) => a - b);
      const p95 = latencies.length
        ? latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))]
        : 0;
      const errors = allSpans.filter((s) => s.status_code === "error").length;
      return {
        traceCount: traces.length,
        spanCount: allSpans.length,
        errorRate: allSpans.length ? errors / allSpans.length : 0,
        p95LatencyMs: p95,
        totalTokens: traces.reduce((a, t) => a + t.totalTokens, 0),
        totalCost: Number(traces.reduce((a, t) => a + t.totalCost, 0).toFixed(2)),
        modelCount: new Set(traces.flatMap((t) => t.models)).size,
      };
    }

    const defaults: AiObsOverview = {
      traceCount: 0,
      spanCount: 0,
      errorRate: 0,
      p95LatencyMs: 0,
      totalTokens: 0,
      totalCost: 0,
      modelCount: 0,
    };
    try {
      const params = new URLSearchParams();
      const fromIso = isoParam(from);
      const toIso = isoParam(to);
      if (fromIso) params.append("from", fromIso);
      if (toIso) params.append("to", toIso);
      const qs = params.toString();
      const resp = await collectorClient.get<AiObsOverview>(
        `${AI_OBS_ENDPOINTS.OVERVIEW}${qs ? `?${qs}` : ""}`,
      );
      const r = (resp.data ?? {}) as Partial<AiObsOverview>;
      return {
        traceCount: Number(r.traceCount) || 0,
        spanCount: Number(r.spanCount) || 0,
        errorRate: Number(r.errorRate) || 0,
        p95LatencyMs: Number(r.p95LatencyMs) || 0,
        totalTokens: Number(r.totalTokens) || 0,
        totalCost: Number(r.totalCost) || 0,
        modelCount: Number(r.modelCount) || 0,
      };
    } catch {
      return defaults;
    }
  },

  async getTraces(query: LlmTraceQuery = {}): Promise<LlmTraceListResult> {
    if (config.useMock) {
      let traces = tracesInWindow(mock().traces, query.from, query.to);
      if (query.search) {
        const q = query.search.toLowerCase();
        traces = traces.filter(
          (t) =>
            t.traceId.toLowerCase().includes(q) ||
            t.rootModel.toLowerCase().includes(q) ||
            t.rootOperation.toLowerCase().includes(q),
        );
      }
      if (query.status) traces = traces.filter((t) => t.status === query.status);
      if (query.model) traces = traces.filter((t) => t.models.includes(query.model!));
      const limit = query.limit ?? 50;
      const offset = query.offset ?? 0;
      return {
        data: traces.slice(offset, offset + limit),
        meta: { total: traces.length, page: Math.floor(offset / limit) + 1, limit },
      };
    }

    try {
      const params = new URLSearchParams();
      const fromIso = isoParam(query.from);
      const toIso = isoParam(query.to);
      if (fromIso) params.append("from", fromIso);
      if (toIso) params.append("to", toIso);
      if (query.limit) params.append("limit", String(query.limit));
      if (query.offset) params.append("offset", String(query.offset));
      if (query.search) params.append("search", query.search);
      if (query.status) params.append("status", query.status);
      if (query.model) params.append("model", query.model);
      const qs = params.toString();
      // Envelope `{ success, data, meta }` — collectorClient.get returns it as-is
      // (resp.data = payload, resp.meta = pagination). data is BackendLlmTrace[].
      const resp = await collectorClient.get<BackendLlmTrace[]>(
        `${AI_OBS_ENDPOINTS.TRACES}${qs ? `?${qs}` : ""}`,
      );
      const rawList = Array.isArray(resp?.data) ? resp.data : [];
      const data = rawList.map(adaptTrace);
      const limit = query.limit ?? 50;
      // `meta` is on the backend envelope but not on the ApiResponse<T> type.
      const respMeta = (resp as { meta?: LlmTraceListResult["meta"] })?.meta;
      const meta = respMeta ?? {
        total: data.length,
        page: 1,
        limit,
      };
      return { data, meta };
    } catch {
      return { data: [], meta: { total: 0, page: 1, limit: query.limit ?? 50 } };
    }
  },

  async getTrace(
    traceId: string,
    window?: { from?: number; to?: number },
  ): Promise<LlmTrace | null> {
    if (config.useMock) {
      return mock().traces.find((t) => t.traceId === traceId) ?? null;
    }
    try {
      const resp = await collectorClient.get<BackendLlmTrace>(
        `${AI_OBS_ENDPOINTS.TRACE(traceId)}${windowQs(window)}`,
      );
      return resp?.data ? adaptTrace(resp.data) : null;
    } catch {
      return null;
    }
  },

  async getSpans(
    traceId: string,
    window?: { from?: number; to?: number },
  ): Promise<LlmSpan[]> {
    if (config.useMock) {
      return mock().spansByTrace.get(traceId) ?? [];
    }
    try {
      const resp = await collectorClient.get<BackendLlmSpan[]>(
        `${AI_OBS_ENDPOINTS.TRACE_SPANS(traceId)}${windowQs(window)}`,
      );
      const raw = Array.isArray(resp?.data) ? resp.data : [];
      return raw.map(adaptSpan);
    } catch {
      return [];
    }
  },
};

export default aiObsApi;
