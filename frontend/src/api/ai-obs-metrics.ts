/**
 * AI Observability Metrics API client (LLM Metrics Dashboard).
 *
 * Endpoint constants + typed client + a `config.useMock` branch that returns
 * realistic metric series so the LLM Metrics Dashboard renders end-to-end before
 * the backend `/api/v2/ai-obs/metrics` surface has live data.
 *
 * Backend contract (built + live-CH verified server-side) — envelope
 * `{ success, data, meta? }`, all guarded by `ai-obs:read`:
 *  - GET /api/v2/ai-obs/metrics/timeseries?from&to&intervalSec → AiObsTimeseriesBucket[]
 *  - GET /api/v2/ai-obs/metrics/models?from&to&limit           → AiObsModelBreakdown
 *  - GET /api/v2/ai-obs/metrics/token-details?from&to          → AiObsTokenDetails
 *  - GET /api/v2/ai-obs/metrics/annotation-scores?from&to      → AiObsAnnotationScores
 *  - GET /api/v2/ai-obs/metrics/attribute-cardinality?from&to  → AiObsAttributeCardinality
 *  - GET /api/v2/ai-obs/metrics/anomalies?from&to              → AiObsAnomalies
 *
 * `from`/`to` are ISO-8601 strings (backend validates with @IsDateString), NOT
 * epoch-ms — sending a numeric string would 400. The types below mirror the
 * NestJS repository interface (IAiObsMetricsRepository) field-for-field.
 */
import { collectorClient } from "./collector";
import { config } from "@/config";

// ── Endpoints ────────────────────────────────────────────────────────────────
export const AI_OBS_METRICS_ENDPOINTS = {
  TIMESERIES: "/api/v2/ai-obs/metrics/timeseries",
  MODELS: "/api/v2/ai-obs/metrics/models",
  TOKEN_DETAILS: "/api/v2/ai-obs/metrics/token-details",
  ANNOTATION_SCORES: "/api/v2/ai-obs/metrics/annotation-scores",
  ATTRIBUTE_CARDINALITY: "/api/v2/ai-obs/metrics/attribute-cardinality",
  ANOMALIES: "/api/v2/ai-obs/metrics/anomalies",
} as const;

// ── Types (mirror IAiObsMetricsRepository exactly) ─────────────────────────────
export interface AiObsTimeseriesBucket {
  ts: number; // UTC epoch ms (bucket start)
  traceCount: number;
  latencyP50: number;
  latencyP90: number;
  latencyP95: number;
  latencyP99: number;
  costUsd: number;
  promptTokens: number;
  completionTokens: number;
  llmSpanCount: number;
  llmErrorCount: number;
  toolSpanCount: number;
  toolErrorCount: number;
}

export interface ModelUsage {
  modelId: string;
  provider: string;
  costUsd: number;
  totalTokens: number;
  spanCount: number;
}

export interface AiObsModelBreakdown {
  byCost: ModelUsage[];
  byTokens: ModelUsage[];
}

export interface PromptTokenDetails {
  total: number;
  cached: number;
  audio: number;
  uncached: number;
}

export interface CompletionTokenDetails {
  total: number;
  reasoning: number;
  audio: number;
  text: number;
}

export interface AiObsTokenDetails {
  prompt: PromptTokenDetails;
  completion: CompletionTokenDetails;
}

export interface AnnotationScoreGroup {
  name: string;
  avgScore: number;
  count: number;
}

export interface AiObsAnnotationScores {
  span: AnnotationScoreGroup[];
  trace: AnnotationScoreGroup[];
  session: AnnotationScoreGroup[];
  evalScores: AnnotationScoreGroup[];
}

export type CostTier = "high" | "medium" | "low";

export interface AttributeCardinality {
  columnName: string;
  tier: string;
  uniqEstimate: number;
  growthPct7d: number;
  filterQueryCount: number;
  p95ScanRows: number;
  costDriverScore: number;
  costTier: CostTier;
  profiled: boolean;
}

export interface AiObsAttributeCardinality {
  tableName: string;
  attributes: AttributeCardinality[];
  totalUniqEstimate: number;
  hasProfileData: boolean;
}

export interface ModelAnomaly {
  modelId: string;
  metric: "cost" | "latency";
  currentMean: number;
  priorMean: number;
  pctChange: number;
  zScore: number;
  isAnomaly: boolean;
}

export interface AiObsAnomalies {
  anomalies: ModelAnomaly[];
  priorFrom: number;
  priorTo: number;
}

/** Window passed by the composable — epoch ms in, serialized to ISO for the API. */
export interface MetricsQueryWindow {
  from: number; // epoch ms
  to: number; // epoch ms
  intervalSec?: number;
  limit?: number;
  /** Optional registered AI-agent slug — scopes the series to one agent. */
  agent?: string;
}

// ── Query-string helper ────────────────────────────────────────────────────────
function windowParams(w: MetricsQueryWindow): string {
  const params = new URLSearchParams();
  params.append("from", new Date(w.from).toISOString());
  params.append("to", new Date(w.to).toISOString());
  if (w.intervalSec) params.append("intervalSec", String(w.intervalSec));
  if (w.limit) params.append("limit", String(w.limit));
  if (w.agent) params.append("agent", w.agent);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

// ── Realistic mock (renders the dashboard without live data) ───────────────────
// Mirror the backend demo seed (seed-ai-obs-demo-ch.ts) model catalog so the
// mock and the live-seeded backend agree on which models exist.
const MOCK_MODELS = [
  { modelId: "claude-opus-4-8", provider: "anthropic" },
  { modelId: "claude-sonnet-4-5", provider: "anthropic" },
  { modelId: "gpt-4o", provider: "openai" },
  { modelId: "gpt-4o-mini", provider: "openai" },
];

function seeded(i: number, base: number, jitter: number): number {
  // Deterministic pseudo-random so the mock is stable across renders.
  const s = Math.sin(i * 12.9898) * 43758.5453;
  return base + (s - Math.floor(s)) * jitter;
}

function mockTimeseries(w: MetricsQueryWindow): AiObsTimeseriesBucket[] {
  const intervalMs = (w.intervalSec ?? 3600) * 1000;
  const span = Math.max(intervalMs, w.to - w.from);
  const count = Math.min(96, Math.max(6, Math.floor(span / intervalMs)));
  const step = span / count;
  const buckets: AiObsTimeseriesBucket[] = [];
  for (let i = 0; i < count; i++) {
    const traceCount = Math.round(seeded(i, 40, 60));
    const p50 = Math.round(seeded(i + 1, 380, 220));
    const promptTokens = Math.round(seeded(i + 2, 12000, 8000));
    const completionTokens = Math.round(seeded(i + 3, 4000, 3500));
    const llmSpanCount = Math.round(seeded(i + 4, 120, 90));
    const toolSpanCount = Math.round(seeded(i + 5, 60, 50));
    buckets.push({
      ts: Math.round(w.from + i * step),
      traceCount,
      latencyP50: p50,
      latencyP90: Math.round(p50 * 1.7),
      latencyP95: Math.round(p50 * 2.1),
      latencyP99: Math.round(p50 * 3.2),
      costUsd: Number(seeded(i + 6, 1.2, 3.5).toFixed(4)),
      promptTokens,
      completionTokens,
      llmSpanCount,
      llmErrorCount: Math.round(seeded(i + 7, 1, 6)),
      toolSpanCount,
      toolErrorCount: Math.round(seeded(i + 8, 0, 3)),
    });
  }
  return buckets;
}

function mockModelBreakdown(w: MetricsQueryWindow): AiObsModelBreakdown {
  const rows: ModelUsage[] = MOCK_MODELS.map((m, i) => ({
    modelId: m.modelId,
    provider: m.provider,
    costUsd: Number(seeded(i + 10, 12, 90).toFixed(2)),
    totalTokens: Math.round(seeded(i + 11, 200000, 1500000)),
    spanCount: Math.round(seeded(i + 12, 800, 6000)),
  }));
  const byCost = [...rows].sort((a, b) => b.costUsd - a.costUsd).slice(0, w.limit ?? 10);
  const byTokens = [...rows].sort((a, b) => b.totalTokens - a.totalTokens).slice(0, w.limit ?? 10);
  return { byCost, byTokens };
}

function mockTokenDetails(): AiObsTokenDetails {
  const promptTotal = 4_200_000;
  const cached = 1_050_000;
  const promptAudio = 180_000;
  const completionTotal = 1_350_000;
  const reasoning = 420_000;
  const completionAudio = 60_000;
  return {
    prompt: {
      total: promptTotal,
      cached,
      audio: promptAudio,
      uncached: promptTotal - cached - promptAudio,
    },
    completion: {
      total: completionTotal,
      reasoning,
      audio: completionAudio,
      text: completionTotal - reasoning - completionAudio,
    },
  };
}

function mockAnnotationScores(): AiObsAnnotationScores {
  const grp = (name: string, base: number, i: number): AnnotationScoreGroup => ({
    name,
    avgScore: Number(seeded(i, base, 0.25).toFixed(3)),
    count: Math.round(seeded(i + 1, 40, 200)),
  });
  return {
    span: [grp("relevance", 0.72, 20), grp("toxicity", 0.05, 21), grp("groundedness", 0.81, 22)],
    trace: [grp("helpfulness", 0.78, 30), grp("coherence", 0.83, 31)],
    session: [grp("satisfaction", 0.69, 40), grp("resolution", 0.74, 41)],
    evalScores: [grp("hallucination", 0.12, 50), grp("qa-correctness", 0.86, 51)],
  };
}

function mockAttributeCardinality(): AiObsAttributeCardinality {
  const cols: Array<[string, string, number, number, number, number, CostTier, boolean]> = [
    ["session_id", "high", 182_000, 34.2, 210, 4_100_000, "high", true],
    ["user_id", "high", 96_400, 18.7, 540, 2_600_000, "high", true],
    ["prompt_hash", "high", 74_100, 41.0, 60, 1_900_000, "medium", false],
    ["model_id", "medium", 42, -2.1, 980, 320_000, "low", true],
    ["provider_type", "low", 9, 0.0, 610, 120_000, "low", true],
    ["operation_name", "medium", 168, 5.4, 430, 260_000, "low", false],
  ];
  const attributes: AttributeCardinality[] = cols.map((c) => ({
    columnName: c[0],
    tier: c[1],
    uniqEstimate: c[2],
    growthPct7d: c[3],
    filterQueryCount: c[4],
    p95ScanRows: c[5],
    costDriverScore: c[2] * Math.max(c[5], 1),
    costTier: c[6],
    profiled: c[7],
  }));
  return {
    tableName: "llm_spans",
    attributes,
    totalUniqEstimate: attributes.reduce((a, x) => a + x.uniqEstimate, 0),
    hasProfileData: true,
  };
}

function mockAnomalies(w: MetricsQueryWindow): AiObsAnomalies {
  const anomalies: ModelAnomaly[] = [
    { modelId: "claude-opus-4-8", metric: "cost", currentMean: 4.8, priorMean: 2.1, pctChange: 128.6, zScore: 3.4, isAnomaly: true },
    { modelId: "gpt-4o", metric: "latency", currentMean: 1420, priorMean: 980, pctChange: 44.9, zScore: 2.6, isAnomaly: true },
    { modelId: "gpt-4o-mini", metric: "cost", currentMean: 0.9, priorMean: 1.0, pctChange: -10.0, zScore: 0.6, isAnomaly: false },
    { modelId: "claude-sonnet-4-5", metric: "latency", currentMean: 640, priorMean: 610, pctChange: 4.9, zScore: 0.4, isAnomaly: false },
  ];
  const priorSpan = w.to - w.from;
  return { anomalies, priorFrom: w.from - priorSpan, priorTo: w.from };
}

async function safeGet<T>(url: string, fallback: T): Promise<T> {
  try {
    const resp = await collectorClient.get<T>(url);
    return (resp?.data ?? fallback) as T;
  } catch {
    return fallback;
  }
}

// ── Client ─────────────────────────────────────────────────────────────────────
export const aiObsMetricsApi = {
  async getTimeseries(w: MetricsQueryWindow): Promise<AiObsTimeseriesBucket[]> {
    if (config.useMock) return mockTimeseries(w);
    const data = await safeGet<AiObsTimeseriesBucket[]>(
      `${AI_OBS_METRICS_ENDPOINTS.TIMESERIES}${windowParams(w)}`,
      [],
    );
    return Array.isArray(data) ? data : [];
  },

  async getModelBreakdown(w: MetricsQueryWindow): Promise<AiObsModelBreakdown> {
    if (config.useMock) return mockModelBreakdown(w);
    return safeGet<AiObsModelBreakdown>(
      `${AI_OBS_METRICS_ENDPOINTS.MODELS}${windowParams(w)}`,
      { byCost: [], byTokens: [] },
    );
  },

  async getTokenDetails(w: MetricsQueryWindow): Promise<AiObsTokenDetails> {
    if (config.useMock) return mockTokenDetails();
    return safeGet<AiObsTokenDetails>(
      `${AI_OBS_METRICS_ENDPOINTS.TOKEN_DETAILS}${windowParams(w)}`,
      {
        prompt: { total: 0, cached: 0, audio: 0, uncached: 0 },
        completion: { total: 0, reasoning: 0, audio: 0, text: 0 },
      },
    );
  },

  async getAnnotationScores(w: MetricsQueryWindow): Promise<AiObsAnnotationScores> {
    if (config.useMock) return mockAnnotationScores();
    return safeGet<AiObsAnnotationScores>(
      `${AI_OBS_METRICS_ENDPOINTS.ANNOTATION_SCORES}${windowParams(w)}`,
      { span: [], trace: [], session: [], evalScores: [] },
    );
  },

  async getAttributeCardinality(w: MetricsQueryWindow): Promise<AiObsAttributeCardinality> {
    if (config.useMock) return mockAttributeCardinality();
    return safeGet<AiObsAttributeCardinality>(
      `${AI_OBS_METRICS_ENDPOINTS.ATTRIBUTE_CARDINALITY}${windowParams(w)}`,
      { tableName: "llm_spans", attributes: [], totalUniqEstimate: 0, hasProfileData: false },
    );
  },

  async getAnomalies(w: MetricsQueryWindow): Promise<AiObsAnomalies> {
    if (config.useMock) return mockAnomalies(w);
    return safeGet<AiObsAnomalies>(
      `${AI_OBS_METRICS_ENDPOINTS.ANOMALIES}${windowParams(w)}`,
      { anomalies: [], priorFrom: w.from, priorTo: w.to },
    );
  },
};

export default aiObsMetricsApi;
