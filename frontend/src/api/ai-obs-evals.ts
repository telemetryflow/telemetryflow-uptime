/**
 * AI-Observability — Evals & Datasets API client (Wave 5).
 *
 * Endpoint constants + typed client + a `config.useMock` branch returning
 * realistic datasets, evaluations, eval-results and score distributions so the
 * UI renders end-to-end before the backend `/api/v2/ai-obs` eval surface has
 * data.
 *
 * Backend contract:
 *  - GET  /api/v2/ai-obs/datasets                                  → { data: Dataset[], meta }
 *  - GET  /api/v2/ai-obs/datasets/:id                              → { dataset, examples[] }
 *  - GET  /api/v2/ai-obs/evaluations                              → { data: Evaluation[], meta }
 *  - GET  /api/v2/ai-obs/evaluations/:id/results                  → { data: EvalResult[], meta }
 *  - GET  /api/v2/ai-obs/evaluations/:id/score-distribution      → EvalScoreAggregate
 *  - GET  /api/v2/ai-obs/annotations                             → { data: Annotation[], meta }
 */
import { collectorClient } from "./collector";
import { config } from "@/config";

// ── Endpoints ────────────────────────────────────────────────────────────────
export const AI_OBS_EVAL_ENDPOINTS = {
  DATASETS: "/api/v2/ai-obs/datasets",
  DATASET: (id: string) => `/api/v2/ai-obs/datasets/${id}`,
  EVALUATIONS: "/api/v2/ai-obs/evaluations",
  EVALUATION: (id: string) => `/api/v2/ai-obs/evaluations/${id}`,
  EVAL_RESULTS: (id: string) => `/api/v2/ai-obs/evaluations/${id}/results`,
  EVAL_SCORE_DIST: (id: string) =>
    `/api/v2/ai-obs/evaluations/${id}/score-distribution`,
  ANNOTATIONS: "/api/v2/ai-obs/annotations",
} as const;

// ── Types ─────────────────────────────────────────────────────────────────────
export interface Dataset {
  id: string;
  name: string;
  slug: string;
  description: string;
  version: number;
  source: string;
  exampleCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Evaluation {
  id: string;
  datasetId: string | null;
  name: string;
  evaluatorType: string;
  evaluatorName: string;
  status: string;
  judgePrompt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EvalResult {
  id: string;
  evaluationId: string;
  runLabel: string | null;
  totalExamples: number;
  passedCount: number;
  failedCount: number;
  passRate: number;
  meanScore: number | null;
  status: string;
  createdAt: string;
}

export interface ScoreDistributionBucket {
  bucket: string;
  count: number;
}

export interface EvalScoreAggregate {
  totalScores: number;
  meanScore: number;
  passRate: number;
  distribution: ScoreDistributionBucket[];
}

export interface Annotation {
  id: string;
  targetType: string;
  traceId: string | null;
  label: string | null;
  score: number | null;
  passed: boolean | null;
  note: string | null;
  status: string;
  createdAt: string;
}

export interface ListMeta {
  total: number;
  limit: number;
  offset: number;
}

export interface ListResult<T> {
  data: T[];
  meta: ListMeta;
}

// ── Mock data ───────────────────────────────────────────────────────────────
const MOCK_EVALUATORS = [
  { name: "helpfulness-judge", type: "llm_judge" },
  { name: "correctness-judge", type: "llm_judge" },
  { name: "toxicity-guard", type: "llm_judge" },
  { name: "exact-match", type: "code" },
];

function mockDatasets(): Dataset[] {
  const now = Date.now();
  return [
    { id: "ds-support", name: "Support QA Golden Set", slug: "support-qa-golden-set", source: "manual" },
    { id: "ds-rag", name: "RAG Retrieval Eval", slug: "rag-retrieval", source: "manual" },
    { id: "ds-agent", name: "Agent Tool-Use Traces", slug: "agent-tool-use", source: "trace_sample" },
  ].map((d, i) => ({
    ...d,
    description: `Curated examples for ${d.name}`,
    version: 1,
    exampleCount: 40 + i * 25,
    createdAt: new Date(now - (i + 3) * 86400000).toISOString(),
    updatedAt: new Date(now - i * 3600000).toISOString(),
  }));
}

function mockEvaluations(): Evaluation[] {
  const now = Date.now();
  const datasets = mockDatasets();
  return MOCK_EVALUATORS.map((e, i) => ({
    id: `eval-${i}`,
    datasetId: datasets[i % datasets.length].id,
    name: `${e.name} on ${datasets[i % datasets.length].name}`,
    evaluatorType: e.type,
    evaluatorName: e.name,
    status: "active",
    judgePrompt:
      e.type === "llm_judge"
        ? "Score the actual output for accuracy and helpfulness from 0 to 1."
        : null,
    createdAt: new Date(now - (i + 1) * 86400000).toISOString(),
    updatedAt: new Date(now - i * 7200000).toISOString(),
  }));
}

function mockResults(evaluationId: string): EvalResult[] {
  const now = Date.now();
  return Array.from({ length: 5 }).map((_, i) => {
    const total = 40 + i * 3;
    const passRate = 0.72 + (i % 3) * 0.06;
    const passed = Math.round(total * passRate);
    return {
      id: `${evaluationId}-run-${i}`,
      evaluationId,
      runLabel: `run #${5 - i}`,
      totalExamples: total,
      passedCount: passed,
      failedCount: total - passed,
      passRate,
      meanScore: Number((0.68 + (i % 4) * 0.05).toFixed(3)),
      status: "completed",
      createdAt: new Date(now - i * 43200000).toISOString(),
    };
  });
}

function mockDistribution(): EvalScoreAggregate {
  const distribution: ScoreDistributionBucket[] = Array.from({ length: 10 }).map(
    (_, b) => ({
      bucket: String(b),
      // Skewed toward high scores.
      count: Math.round(4 + b * b * 1.6),
    }),
  );
  const totalScores = distribution.reduce((a, d) => a + d.count, 0);
  return { totalScores, meanScore: 0.74, passRate: 0.78, distribution };
}

function mockAnnotations(): Annotation[] {
  const now = Date.now();
  const labels = ["hallucination", "correct", "off-topic", "unsafe", "correct"];
  return labels.map((label, i) => ({
    id: `anno-${i}`,
    targetType: i % 2 === 0 ? "trace" : "example",
    traceId: i % 2 === 0 ? `llm-trace-${i}` : null,
    label,
    score: Number((0.3 + (i % 5) * 0.15).toFixed(2)),
    passed: label === "correct",
    note: `Reviewer note for ${label}`,
    status: i < 2 ? "open" : "resolved",
    createdAt: new Date(now - i * 3600000).toISOString(),
  }));
}

function paginate<T>(items: T[], limit = 50, offset = 0): ListResult<T> {
  return {
    data: items.slice(offset, offset + limit),
    meta: { total: items.length, limit, offset },
  };
}

// ── Client ─────────────────────────────────────────────────────────────────────
export const aiObsEvalsApi = {
  async getDatasets(search?: string): Promise<ListResult<Dataset>> {
    if (config.useMock) {
      let items = mockDatasets();
      if (search) {
        const q = search.toLowerCase();
        items = items.filter(
          (d) => d.name.toLowerCase().includes(q) || d.slug.toLowerCase().includes(q),
        );
      }
      return paginate(items);
    }
    try {
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      const qs = params.toString();
      const resp = await collectorClient.get<Dataset[]>(
        `${AI_OBS_EVAL_ENDPOINTS.DATASETS}${qs ? `?${qs}` : ""}`,
      );
      const data = Array.isArray(resp?.data) ? resp.data : [];
      const meta = (resp as { meta?: ListMeta })?.meta ?? {
        total: data.length,
        limit: 50,
        offset: 0,
      };
      return { data, meta };
    } catch {
      return { data: [], meta: { total: 0, limit: 50, offset: 0 } };
    }
  },

  async getEvaluations(search?: string): Promise<ListResult<Evaluation>> {
    if (config.useMock) {
      let items = mockEvaluations();
      if (search) {
        const q = search.toLowerCase();
        items = items.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.evaluatorName.toLowerCase().includes(q),
        );
      }
      return paginate(items);
    }
    try {
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      const qs = params.toString();
      const resp = await collectorClient.get<Evaluation[]>(
        `${AI_OBS_EVAL_ENDPOINTS.EVALUATIONS}${qs ? `?${qs}` : ""}`,
      );
      const data = Array.isArray(resp?.data) ? resp.data : [];
      const meta = (resp as { meta?: ListMeta })?.meta ?? {
        total: data.length,
        limit: 50,
        offset: 0,
      };
      return { data, meta };
    } catch {
      return { data: [], meta: { total: 0, limit: 50, offset: 0 } };
    }
  },

  async getResults(evaluationId: string): Promise<ListResult<EvalResult>> {
    if (config.useMock) return paginate(mockResults(evaluationId));
    try {
      const resp = await collectorClient.get<EvalResult[]>(
        AI_OBS_EVAL_ENDPOINTS.EVAL_RESULTS(evaluationId),
      );
      const data = Array.isArray(resp?.data) ? resp.data : [];
      const meta = (resp as { meta?: ListMeta })?.meta ?? {
        total: data.length,
        limit: 50,
        offset: 0,
      };
      return { data, meta };
    } catch {
      return { data: [], meta: { total: 0, limit: 50, offset: 0 } };
    }
  },

  async getScoreDistribution(evaluationId: string): Promise<EvalScoreAggregate> {
    if (config.useMock) return mockDistribution();
    const empty: EvalScoreAggregate = {
      totalScores: 0,
      meanScore: 0,
      passRate: 0,
      distribution: [],
    };
    try {
      const resp = await collectorClient.get<EvalScoreAggregate>(
        AI_OBS_EVAL_ENDPOINTS.EVAL_SCORE_DIST(evaluationId),
      );
      return (resp?.data as EvalScoreAggregate) ?? empty;
    } catch {
      return empty;
    }
  },

  async getAnnotations(status?: string): Promise<ListResult<Annotation>> {
    if (config.useMock) {
      let items = mockAnnotations();
      if (status) items = items.filter((a) => a.status === status);
      return paginate(items);
    }
    try {
      const params = new URLSearchParams();
      if (status) params.append("status", status);
      const qs = params.toString();
      const resp = await collectorClient.get<Annotation[]>(
        `${AI_OBS_EVAL_ENDPOINTS.ANNOTATIONS}${qs ? `?${qs}` : ""}`,
      );
      const data = Array.isArray(resp?.data) ? resp.data : [];
      const meta = (resp as { meta?: ListMeta })?.meta ?? {
        total: data.length,
        limit: 50,
        offset: 0,
      };
      return { data, meta };
    } catch {
      return { data: [], meta: { total: 0, limit: 50, offset: 0 } };
    }
  },
};

export default aiObsEvalsApi;
