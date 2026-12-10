import type { RouteRecordRaw } from "vue-router";

// AI Observability — LLM traces, flame graph & stack profiler.
// Lives under /signals/ai-obs/* (decoupled from the AI nav domain, like APM
// under /signals/apm/*). View files under src/views/ai-obs/.
export const aiObservabilityRoutes: RouteRecordRaw[] = [
  {
    path: "signals/ai-obs/traces",
    name: "AiObsTraces",
    component: () => import("@/views/ai-obs/index.vue"),
    meta: {
      title: "AI Observability",
      icon: "carbon:machine-learning-model",
      requiredPermissions: ["ai-intelligence:read"],
    },
  },
  {
    // Metrics dashboard — declared BEFORE the :traceId detail so "metrics" is
    // not captured as a traceId.
    path: "signals/ai-obs/metrics",
    name: "AiObsMetrics",
    component: () => import("@/views/ai-obs/metrics/index.vue"),
    meta: {
      title: "AI Observability — Metrics",
      icon: "carbon:chart-multitype",
      requiredPermissions: ["ai-obs:read"],
    },
  },
  {
    // Flame route declared BEFORE the :traceId detail so "/flame" is not
    // captured as a traceId.
    path: "signals/ai-obs/traces/flame/:traceId?",
    name: "AiObsFlame",
    component: () => import("@/views/ai-obs/flame.vue"),
    meta: {
      title: "AI Observability — Flame Graph",
      icon: "carbon:chart-stacked",
      requiredPermissions: ["ai-intelligence:read"],
    },
  },
  {
    // Trace detail — APM-grade: stat row + Waterfall + Flame + per-model
    // comparison. The flame-only page (above) remains for back-compat.
    path: "signals/ai-obs/traces/:traceId",
    name: "AiObsTraceDetail",
    component: () => import("@/views/ai-obs/detail.vue"),
    meta: {
      title: "AI Observability — Trace Detail",
      icon: "carbon:machine-learning-model",
      requiredPermissions: ["ai-intelligence:read"],
    },
  },
  {
    // Wave 6 — LLM Playground (Model Comparison). Declared before the
    // traces/:traceId detail so it is never captured as a traceId.
    path: "signals/ai-obs/playground",
    name: "AiObsPlayground",
    component: () => import("@/views/ai-obs/playground/index.vue"),
    meta: {
      title: "AI Observability — Playground",
      icon: "carbon:compare",
      requiredPermissions: ["ai-obs:read"],
    },
  },
  {
    // Wave 7 — AI Monitors (findings). Declared before the traces/:traceId
    // detail so it is never captured as a traceId.
    path: "signals/ai-obs/monitors",
    name: "AiObsMonitors",
    component: () => import("@/views/ai-obs/monitors/index.vue"),
    meta: {
      title: "AI Observability — Monitors",
      icon: "carbon:warning-hex",
      requiredPermissions: ["ai-obs:read"],
    },
  },
  {
    // Wave 7 — Agent Registry.
    path: "signals/ai-obs/agents",
    name: "AiObsAgents",
    component: () => import("@/views/ai-obs/agents/index.vue"),
    meta: {
      title: "AI Observability — Agent Registry",
      icon: "carbon:bot",
      requiredPermissions: ["ai-obs:read"],
    },
  },
  {
    // Wave 5 — Datasets list.
    path: "signals/ai-obs/datasets",
    name: "AiObsDatasets",
    component: () => import("@/views/ai-obs/datasets/index.vue"),
    meta: {
      title: "AI Observability — Datasets",
      icon: "carbon:data-table",
      requiredPermissions: ["ai-obs:read"],
    },
  },
  {
    // Wave 5 — Evaluations & eval dashboard.
    path: "signals/ai-obs/evaluations",
    name: "AiObsEvaluations",
    component: () => import("@/views/ai-obs/evals/index.vue"),
    meta: {
      title: "AI Observability — Evaluations",
      icon: "carbon:rule-test",
      requiredPermissions: ["ai-obs:read"],
    },
  },
];
