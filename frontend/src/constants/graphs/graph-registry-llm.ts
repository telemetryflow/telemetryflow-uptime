import type { GraphDefinition } from "./types";

/**
 * Graph Registry — LLM / AI Observability (LLM)
 *
 * Client-side derived visualizations for LLM traces. The stack-profile chart
 * (LLM10001) is computed in the browser from the spans array (like APM's
 * TRC10017) — it is a stacked bar over time bucketing each span's active ms by
 * operation, so a single trace still stacks into many flame layers.
 */
export const LLM_GRAPHS: GraphDefinition[] = [
  {
    graphId: "LLM10001",
    module: "LLM",
    title: "Stack Profile Over Time",
    component: "BarChart",
    chartType: "bar",
    signalType: "traces",
    unit: "ms",
    description:
      "Flame graph along the time axis — active span time per bucket, stacked by operation (client-derived from the trace spans).",
    dataSource: "aiObs.selectedTraceSpans",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE signal = 'llm' AND trace_id = $traceId AGGREGATE sum(latency_ms) BY operation, bucket(timestamp)",
        legendFormat: "{{operation}}",
        seriesKey: "operation",
      },
    ],
    view: "ai-obs/flame.vue",
    position: "stack-profile",
    toggleable: true,
  },
  {
    graphId: "LLM10002",
    module: "LLM",
    title: "LLM Traces Over Time",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "count",
    description:
      "Trace volume bucketed over the selected time range (client-derived from the loaded LLM traces).",
    dataSource: "aiObs.traces",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE signal = 'llm' AGGREGATE count() BY bucket(timestamp)",
        legendFormat: "traces",
        seriesKey: "traces",
      },
    ],
    view: "ai-obs/index.vue",
    position: "traces-trend",
    toggleable: false,
  },
  {
    graphId: "LLM10003",
    module: "LLM",
    title: "Examples per Dataset",
    component: "BarChart",
    chartType: "bar",
    signalType: "traces",
    unit: "count",
    description:
      "Curated example count for each evaluation dataset (client-derived from the datasets list).",
    dataSource: "aiObs.datasets",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH datasets AGGREGATE sum(example_count) BY dataset_name",
        legendFormat: "{{dataset_name}}",
        seriesKey: "dataset_name",
      },
    ],
    view: "ai-obs/datasets/index.vue",
    position: "datasets-examples",
    toggleable: false,
  },
  {
    graphId: "LLM10010",
    module: "LLM",
    title: "Eval Score Distribution",
    component: "BarChart",
    chartType: "bar",
    signalType: "traces",
    unit: "count",
    description:
      "Distribution of evaluation run scores bucketed into 0.0–1.0 tenths (client-derived from the selected evaluation's run results).",
    dataSource: "aiObs.evaluations.runResults",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH evals WHERE evaluator_id = $evaluatorId AGGREGATE count() BY bucket(score, 0.1)",
        legendFormat: "examples",
        seriesKey: "score_bucket",
      },
    ],
    view: "ai-obs/evals/index.vue",
    position: "eval-score-distribution",
    toggleable: true,
  },
  {
    graphId: "LLM10004",
    module: "LLM",
    title: "Models per Provider",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "count",
    description:
      "Number of configured BYOLLM models grouped by provider vendor (client-derived from the provider catalog).",
    dataSource: "llm.providers",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "FETCH llm_providers AGGREGATE count() BY provider",
        legendFormat: "{{provider}}",
        seriesKey: "provider",
      },
    ],
    view: "settings/llm/index.vue",
    position: "byollm-models-per-provider",
    toggleable: false,
  },
  {
    graphId: "LLM10005",
    module: "LLM",
    title: "Model Status by Provider",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "count",
    description:
      "Enabled vs disabled model utilisation per provider vendor (client-derived from the provider catalog).",
    dataSource: "llm.providers",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH llm_providers AGGREGATE count() BY provider, enabled",
        legendFormat: "{{enabled}}",
        seriesKey: "enabled",
      },
    ],
    view: "settings/llm/index.vue",
    position: "byollm-status-by-provider",
    toggleable: false,
  },
  {
    graphId: "LLM10006",
    module: "LLM",
    title: "Max Token Capacity by Model",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "tokens",
    description:
      "Configured max-token capacity for the top models (client-derived from the provider catalog).",
    dataSource: "llm.providers",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "FETCH llm_providers AGGREGATE max(max_tokens) BY model_id",
        legendFormat: "{{model_id}}",
        seriesKey: "model_id",
      },
    ],
    view: "settings/llm/index.vue",
    position: "byollm-max-tokens",
    toggleable: false,
  },
  {
    graphId: "LLM10007",
    module: "LLM",
    title: "Token Capacity Distribution",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "tokens",
    description:
      "Distribution of configured max-token capacity across all models, sorted ascending (client-derived from the provider catalog).",
    dataSource: "llm.providers",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH llm_providers AGGREGATE max(max_tokens) BY model_id ORDER BY max_tokens ASC",
        legendFormat: "max_tokens",
        seriesKey: "max_tokens",
      },
    ],
    view: "settings/llm/index.vue",
    position: "byollm-token-distribution",
    toggleable: false,
  },

  // ── AI Observability Metrics Dashboard (LLM10020–LLM10028) ──────────────────
  // Server-derived aggregate metrics over llm_traces / llm_spans (from the
  // /api/v2/ai-obs/metrics/* read API). One entry per dashboard chart panel.
  {
    graphId: "LLM10020",
    module: "LLM",
    title: "Traces Over Time",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "count",
    description:
      "LLM traces started per bucket over the selected window (server-aggregated from llm_traces).",
    dataSource: "aiObs.metrics.timeseries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE signal = 'llm' AGGREGATE count() BY bucket(timestamp, $intervalSec)",
        legendFormat: "traces",
        seriesKey: "traces",
      },
    ],
    view: "ai-obs/metrics/index.vue",
    position: "metrics-traces",
    toggleable: false,
  },
  {
    graphId: "LLM10021",
    module: "LLM",
    title: "Trace Latency Percentiles",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "ms",
    description:
      "Trace-latency p50/p90/p95/p99 per bucket over the selected window (server-aggregated).",
    dataSource: "aiObs.metrics.timeseries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE signal = 'llm' AGGREGATE quantile(0.5,0.9,0.95,0.99)(latency_ms) BY bucket(timestamp, $intervalSec)",
        legendFormat: "{{percentile}}",
        seriesKey: "percentile",
      },
    ],
    view: "ai-obs/metrics/index.vue",
    position: "metrics-latency",
    toggleable: false,
  },
  {
    graphId: "LLM10022",
    module: "LLM",
    title: "LLM Cost Over Time",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "USD",
    description:
      "LLM spend (USD) per bucket over the selected window (server-aggregated from span cost estimates).",
    dataSource: "aiObs.metrics.timeseries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE signal = 'llm' AGGREGATE sum(cost_estimate) BY bucket(timestamp, $intervalSec)",
        legendFormat: "cost",
        seriesKey: "cost",
      },
    ],
    view: "ai-obs/metrics/index.vue",
    position: "metrics-cost",
    toggleable: false,
  },
  {
    graphId: "LLM10023",
    module: "LLM",
    title: "Token Usage — Prompt vs Completion",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "tokens",
    description:
      "Prompt vs completion token usage per bucket (stacked) over the selected window.",
    dataSource: "aiObs.metrics.timeseries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE signal = 'llm' AGGREGATE sum(prompt_tokens), sum(completion_tokens) BY bucket(timestamp, $intervalSec)",
        legendFormat: "{{kind}}",
        seriesKey: "kind",
      },
    ],
    view: "ai-obs/metrics/index.vue",
    position: "metrics-tokens",
    toggleable: false,
  },
  {
    graphId: "LLM10024",
    module: "LLM",
    title: "LLM vs Tool Span Counts",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "count",
    description:
      "LLM span vs tool span counts per bucket over the selected window (server-aggregated).",
    dataSource: "aiObs.metrics.timeseries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE signal = 'llm' AGGREGATE countIf(span_kind='llm'), countIf(span_kind='tool') BY bucket(timestamp, $intervalSec)",
        legendFormat: "{{kind}}",
        seriesKey: "kind",
      },
    ],
    view: "ai-obs/metrics/index.vue",
    position: "metrics-span-activity",
    toggleable: false,
  },
  {
    graphId: "LLM10025",
    module: "LLM",
    title: "LLM & Tool Errors Over Time",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "traces",
    unit: "count",
    description:
      "Errored LLM spans vs errored tool spans per bucket over the selected window.",
    dataSource: "aiObs.metrics.timeseries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE signal = 'llm' AND status_code = 'error' AGGREGATE countIf(span_kind='llm'), countIf(span_kind='tool') BY bucket(timestamp, $intervalSec)",
        legendFormat: "{{kind}}",
        seriesKey: "kind",
      },
    ],
    view: "ai-obs/metrics/index.vue",
    position: "metrics-errors",
    toggleable: false,
  },
  {
    graphId: "LLM10026",
    module: "LLM",
    title: "Prompt Token Details",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "tokens",
    description:
      "Prompt token composition — uncached vs cached vs audio — over the selected window (server-aggregated).",
    dataSource: "aiObs.metrics.tokenDetails",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE signal = 'llm' AGGREGATE sum(prompt_uncached), sum(prompt_cached), sum(prompt_audio)",
        legendFormat: "{{part}}",
        seriesKey: "part",
      },
    ],
    view: "ai-obs/metrics/index.vue",
    position: "metrics-prompt-detail",
    toggleable: false,
  },
  {
    graphId: "LLM10027",
    module: "LLM",
    title: "Completion Token Details",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "tokens",
    description:
      "Completion token composition — text vs reasoning vs audio — over the selected window (server-aggregated).",
    dataSource: "aiObs.metrics.tokenDetails",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE signal = 'llm' AGGREGATE sum(completion_text), sum(completion_reasoning), sum(completion_audio)",
        legendFormat: "{{part}}",
        seriesKey: "part",
      },
    ],
    view: "ai-obs/metrics/index.vue",
    position: "metrics-completion-detail",
    toggleable: false,
  },
  {
    graphId: "LLM10028",
    module: "LLM",
    title: "Annotation & Eval Scores",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "score",
    description:
      "Average span/trace/session annotation scores and automated eval scores over the selected window.",
    dataSource: "aiObs.metrics.annotationScores",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH annotations WHERE signal = 'llm' AGGREGATE avg(score) BY scope, name",
        legendFormat: "{{scope}}",
        seriesKey: "scope",
      },
    ],
    view: "ai-obs/metrics/index.vue",
    position: "metrics-annotations",
    toggleable: false,
  },
  {
    graphId: "LLM10029",
    module: "LLM",
    title: "Playground Latency & Cost by Model",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "",
    description:
      "Per-model latency (ms) and estimated cost (USD) for a side-by-side LLM Playground comparison run.",
    dataSource: "aiObs.playground.run",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE name = 'llm.playground' AGGREGATE avg(latency_ms), sum(cost_estimate) BY model_id",
        legendFormat: "{{model_id}}",
        seriesKey: "model_id",
      },
    ],
    view: "ai-obs/playground/index.vue",
    position: "playground-results",
    toggleable: false,
  },

  // ── AI Observability Monitors — Findings breakdown (LLM10030–LLM10031) ──────
  {
    graphId: "LLM10030",
    module: "LLM",
    title: "Findings by Severity",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "count",
    description:
      "Open monitor findings grouped by severity (critical / warning / info) over the selected window (server-aggregated from monitor findings).",
    dataSource: "aiObs.monitors.findings",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH findings WHERE signal = 'llm' AGGREGATE count() BY severity",
        legendFormat: "{{severity}}",
        seriesKey: "severity",
      },
    ],
    view: "ai-obs/monitors/index.vue",
    position: "findings-by-severity",
    toggleable: false,
  },
  {
    graphId: "LLM10031",
    module: "LLM",
    title: "Findings by Metric",
    component: "DonutChart",
    chartType: "donut",
    signalType: "metrics",
    unit: "count",
    description:
      "Open monitor findings grouped by the metric that triggered them (server-aggregated from monitor findings).",
    dataSource: "aiObs.monitors.findings",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH findings WHERE signal = 'llm' AGGREGATE count() BY metric_type",
        legendFormat: "{{metric_type}}",
        seriesKey: "metric_type",
      },
    ],
    view: "ai-obs/monitors/index.vue",
    position: "findings-by-metric",
    toggleable: false,
  },

  // ── AI Agents Monitoring — per-agent trends (LLM10040–LLM10043) ─────────────
  // Detail-panel mini charts on /signals/ai-obs/agents, scoped to one registered
  // agent via its slug (backend `agent_slug` attribution on llm_spans/llm_traces).
  {
    graphId: "LLM10040",
    module: "LLM",
    title: "Requests",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description:
      "Request (trace) volume over time for this AI agent (server-aggregated from llm_traces scoped by agent_slug).",
    dataSource: "aiObs.metrics.timeseries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH llm_traces WHERE agent_slug = '{agent}' AGGREGATE count() BY bucket",
        legendFormat: "requests",
        seriesKey: "requests",
      },
    ],
    view: "ai-obs/agents/index.vue",
    position: "agent-trends-requests",
    toggleable: false,
  },
  {
    graphId: "LLM10041",
    module: "LLM",
    title: "Errors",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description:
      "LLM + tool error count over time for this AI agent (server-aggregated from llm_spans scoped by agent_slug).",
    dataSource: "aiObs.metrics.timeseries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH llm_spans WHERE agent_slug = '{agent}' AND status_code = 'error' AGGREGATE count() BY bucket",
        legendFormat: "errors",
        seriesKey: "errors",
      },
    ],
    view: "ai-obs/agents/index.vue",
    position: "agent-trends-errors",
    toggleable: false,
  },
  {
    graphId: "LLM10042",
    module: "LLM",
    title: "Latency p95",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms",
    description:
      "95th-percentile trace latency over time for this AI agent (server-aggregated from llm_traces scoped by agent_slug).",
    dataSource: "aiObs.metrics.timeseries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH llm_traces WHERE agent_slug = '{agent}' AGGREGATE quantile(0.95)(latency_ms) BY bucket",
        legendFormat: "p95",
        seriesKey: "p95",
      },
    ],
    view: "ai-obs/agents/index.vue",
    position: "agent-trends-latency",
    toggleable: false,
  },
  {
    graphId: "LLM10043",
    module: "LLM",
    title: "Cost",
    component: "LineChart",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "USD",
    description:
      "Estimated spend over time for this AI agent (server-aggregated from llm_spans scoped by agent_slug).",
    dataSource: "aiObs.metrics.timeseries",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH llm_spans WHERE agent_slug = '{agent}' AGGREGATE sum(cost_estimate) BY bucket",
        legendFormat: "cost",
        seriesKey: "cost",
      },
    ],
    view: "ai-obs/agents/index.vue",
    position: "agent-trends-cost",
    toggleable: false,
  },
  {
    graphId: "LLM10044",
    module: "LLM",
    title: "AI Agents by Provider",
    component: "BarChart",
    chartType: "bar",
    signalType: "mixed",
    unit: "agents",
    description: "Configured AI agent count grouped by provider.",
    dataSource: "ai_agents",
    defaultQueries: [{ dialect: "tfql", expression: "COUNT ai_agents BY provider", seriesKey: "provider" }],
    view: "ai-obs/agents/components/AgentsDistributionChart.vue",
    position: "charts",
    toggleable: true,
  },
];
