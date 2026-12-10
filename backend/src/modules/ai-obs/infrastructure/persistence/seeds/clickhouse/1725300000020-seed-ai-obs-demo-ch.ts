/**
 * AI Observability — ClickHouse demo seed (nested LLM traces + spans).
 *
 * Populates `${database}.llm_traces` and `${database}.llm_spans` for the primary
 * (TDID) organization so the AI-Observability UI (traces list, flamegraph, and
 * stack-traces timeseries) renders end-to-end from the REAL read API instead of
 * an empty result.
 *
 * Shape mirrors the read path (AiObsReadCHRepository):
 *   - trace `status_code` in ('ok','error'); `kind` in (agent|chain|conversation).
 *   - each trace has one root span (parent_span_id='') plus nested children whose
 *     parent_span_id references a span_id within the SAME trace — a real tree the
 *     flamegraph can lay out.
 *   - `span_kind` in (AGENT|CHAIN|LLM|TOOL|RETRIEVER) per OpenInference.
 *   - trace totals (total/input/output tokens, cost_estimate, span_count, latency)
 *     are computed from the sum of the trace's spans so the overview stat row and
 *     the table stay coherent (getOverview aggregates over llm_spans).
 *   - prompt/completion summaries are short, brand-neutral, redacted-style — no
 *     secrets; `attributes` is a JSON String (no simdjson JSONExtract at seed time).
 *
 * Idempotent: skips if demo trace rows already exist for the org (deterministic
 * `demo-aiobs-` trace_id prefix). Skips cleanly if the CH tables or the org are
 * absent. Gated by demoSeedEnabled() (TELEMETRYFLOW_USE_MOCK=true OR
 * SEED_DEMO_DATA=true) — real span emit populates these in production.
 */

import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseSeed } from "../../../../../../database/shared/BaseClickHouseSeed";

type TraceStatus = "ok" | "error";
type TraceKind = "agent" | "chain" | "conversation";
type SpanKind = "AGENT" | "CHAIN" | "LLM" | "TOOL" | "RETRIEVER";

interface ModelSpec {
  modelId: string;
  provider: string;
  /** approximate USD per 1K total tokens, blended in/out */
  costPer1k: number;
}

// REAL enabled model ids (see BYOLLM catalog). Brand-neutral usage.
const MODELS: ModelSpec[] = [
  { modelId: "claude-opus-4-8", provider: "anthropic", costPer1k: 0.03 },
  { modelId: "claude-sonnet-4-5", provider: "anthropic", costPer1k: 0.009 },
  { modelId: "gpt-4o", provider: "openai", costPer1k: 0.01 },
  { modelId: "gpt-4o-mini", provider: "openai", costPer1k: 0.0006 },
];

interface SpanNodeSpec {
  key: string; // local id used to wire children -> parent
  parentKey?: string;
  spanKind: SpanKind;
  name: string;
  model?: ModelSpec; // only LLM spans carry a model
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  status?: TraceStatus;
  errorType?: string;
  promptSummary: string;
  completionSummary: string;
  attributes: Record<string, unknown>;
  /** ms offset from the trace start when this span begins */
  startOffsetMs: number;
}

interface ScenarioSpec {
  name: string;
  kind: TraceKind;
  status: TraceStatus;
  spans: SpanNodeSpec[];
}

interface SpanRow extends Record<string, unknown> {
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
  latency_ms: number;
  status_code: string;
  error_type: string;
  cost_estimate: number;
  attributes: string;
  prompt_summary: string;
  completion_summary: string;
  usage_row_id: string;
  timestamp: string;
}

interface TraceRow extends Record<string, unknown> {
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
  timestamp: string;
}

const DEMO_PREFIX = "demo-aiobs-";

/** ClickHouse DateTime64(3) string 'YYYY-MM-DD HH:MM:SS.mmm' (UTC). */
function chDateTime64(d: Date): string {
  return d.toISOString().replace("T", " ").replace("Z", "");
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** cost for a span from its model + token count */
function spanCost(model: ModelSpec | undefined, totalTokens: number): number {
  if (!model) return 0;
  return round2((totalTokens / 1000) * model.costPer1k * 100) / 100;
}

export class SeedAiObsDemoCH1725300000020 extends BaseClickHouseSeed {
  name = "SeedAiObsDemoCH1725300000020";
  moduleName = "ai-obs";
  order = 20;
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    if (!this.demoSeedEnabled()) {
      this.logSkip(
        "demo seeding disabled (set TELEMETRYFLOW_USE_MOCK=true or SEED_DEMO_DATA=true) — native LLM span emit populates these",
      );
      return;
    }

    // Ensure the target tables exist (migrations run first). Skip cleanly if not.
    const tracesExist = await this.tableExists(client, database, "llm_traces");
    const spansExist = await this.tableExists(client, database, "llm_spans");
    if (!tracesExist || !spansExist) {
      this.logError(
        "llm_traces / llm_spans tables not found — run ai-obs ClickHouse migrations first. Skipping.",
      );
      return;
    }

    const { organizationId, tenantId } = await this.resolvePostgresIds();
    if (!organizationId) {
      this.logError(
        "Primary organization (TELEMETRIDATA) not found in PostgreSQL — run OrganizationsSeed first. Skipping.",
      );
      return;
    }

    // Idempotency: skip if our demo traces already exist for this org.
    const existing = await this.countDemo(client, database, organizationId);
    if (existing > 0) {
      this.logSkip(
        `demo ai-obs traces already present for org (${existing} rows) — skipping`,
      );
      return;
    }

    const scenarios = this.buildScenarios();
    const now = Date.now();
    const traceRows: TraceRow[] = [];
    const spanRows: SpanRow[] = [];

    scenarios.forEach((scenario, idx) => {
      // Spread traces across the last ~24h.
      const traceStartMs = now - Math.round(((idx + 1) / (scenarios.length + 1)) * 24 * 3_600_000);
      const traceStart = new Date(traceStartMs);
      const traceId = `${DEMO_PREFIX}${String(idx + 1).padStart(3, "0")}-${traceStart
        .toISOString()
        .slice(0, 10)}`;
      const sessionId = `${DEMO_PREFIX}sess-${String((idx % 6) + 1).padStart(3, "0")}`;
      const userId = `${DEMO_PREFIX}user-${String((idx % 4) + 1).padStart(3, "0")}`;

      const keyToSpanId = new Map<string, string>();
      scenario.spans.forEach((s, sIdx) => {
        keyToSpanId.set(s.key, `${traceId}-span-${String(sIdx + 1).padStart(2, "0")}`);
      });

      let totalTokens = 0;
      let inputTokens = 0;
      let outputTokens = 0;
      let totalCost = 0;

      for (const s of scenario.spans) {
        const spanId = keyToSpanId.get(s.key)!;
        const parentSpanId = s.parentKey ? keyToSpanId.get(s.parentKey) ?? "" : "";
        const st = s.status ?? "ok";
        const spanTotal = s.promptTokens + s.completionTokens;
        const cost = spanCost(s.model, spanTotal);
        totalTokens += spanTotal;
        inputTokens += s.promptTokens;
        outputTokens += s.completionTokens;
        totalCost += cost;

        const spanTs = new Date(traceStartMs + s.startOffsetMs);
        spanRows.push({
          span_id: spanId,
          trace_id: traceId,
          parent_span_id: parentSpanId,
          organization_id: organizationId,
          tenant_id: tenantId || "",
          span_kind: s.spanKind,
          name: s.name,
          model_id: s.model?.modelId ?? "",
          provider_type: s.model?.provider ?? "",
          prompt_tokens: s.promptTokens,
          completion_tokens: s.completionTokens,
          total_tokens: spanTotal,
          latency_ms: s.latencyMs,
          status_code: st,
          error_type: st === "error" ? s.errorType ?? "runtime_error" : "",
          cost_estimate: cost,
          attributes: JSON.stringify(s.attributes),
          prompt_summary: s.promptSummary,
          completion_summary: s.completionSummary,
          usage_row_id: "",
          timestamp: chDateTime64(spanTs),
        });
      }

      // Trace latency = wall-clock span of the tree (root span end).
      const root = scenario.spans[0];
      const traceLatency = Math.max(
        ...scenario.spans.map((s) => s.startOffsetMs + s.latencyMs),
        root.latencyMs,
      );

      traceRows.push({
        trace_id: traceId,
        organization_id: organizationId,
        tenant_id: tenantId || "",
        name: scenario.name,
        kind: scenario.kind,
        status_code: scenario.status,
        latency_ms: round2(traceLatency),
        total_tokens: totalTokens,
        input_tokens: inputTokens,
        output_tokens: outputTokens,
        span_count: scenario.spans.length,
        cost_estimate: round2(totalCost),
        user_id: userId,
        session_id: sessionId,
        attributes: JSON.stringify({ demo: true, scenario: scenario.name }),
        timestamp: chDateTime64(traceStart),
      });
    });

    await this.insertBatch(client, database, "llm_traces", traceRows);
    await this.insertBatch(client, database, "llm_spans", spanRows);

    this.logSuccess(
      `Seeded ${traceRows.length} llm_traces + ${spanRows.length} llm_spans for org ${organizationId}`,
    );
  }

  private async tableExists(
    client: ClickHouseClient,
    database: string,
    table: string,
  ): Promise<boolean> {
    try {
      const result = await client.query({
        query: `EXISTS TABLE ${database}.${table}`,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as Array<{ result: number }>;
      return Number(rows[0]?.result ?? 0) === 1;
    } catch {
      return false;
    }
  }

  /** Fallback demo-row count (used if the parametrized countRecords path throws). */
  private async countDemo(
    client: ClickHouseClient,
    database: string,
    organizationId: string,
  ): Promise<number> {
    try {
      const result = await client.query({
        query: `SELECT count() AS count FROM ${database}.llm_traces
                WHERE organization_id = {orgId:String}
                  AND startsWith(trace_id, {prefix:String})`,
        query_params: { orgId: organizationId, prefix: DEMO_PREFIX },
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as Array<{ count: string }>;
      return parseInt(rows[0]?.count || "0", 10);
    } catch {
      return 0;
    }
  }

  /**
   * Build ~16 varied trace scenarios (mix of agent/chain/conversation, ok/error)
   * each with a real nested span tree (3–8 spans).
   */
  private buildScenarios(): ScenarioSpec[] {
    const opus = MODELS[0];
    const sonnet = MODELS[1];
    const gpt4o = MODELS[2];
    const gpt4oMini = MODELS[3];

    const scenarios: ScenarioSpec[] = [];

    // 1. RAG document Q&A (chain): retriever + LLM
    scenarios.push({
      name: "RAG document Q&A",
      kind: "chain",
      status: "ok",
      spans: [
        {
          key: "root",
          spanKind: "CHAIN",
          name: "rag.query",
          promptTokens: 0,
          completionTokens: 0,
          latencyMs: 2100,
          promptSummary: "User question over the knowledge base",
          completionSummary: "Answer with cited sources",
          attributes: { pipeline: "rag", topK: 5 },
          startOffsetMs: 0,
        },
        {
          key: "retrieve",
          parentKey: "root",
          spanKind: "RETRIEVER",
          name: "vector.search",
          promptTokens: 0,
          completionTokens: 0,
          latencyMs: 320,
          promptSummary: "Embed query and search vector index",
          completionSummary: "5 chunks retrieved (score 0.71-0.89)",
          attributes: { index: "docs-v2", topK: 5, hits: 5 },
          startOffsetMs: 40,
        },
        {
          key: "llm",
          parentKey: "root",
          spanKind: "LLM",
          name: "chat.completion",
          model: sonnet,
          promptTokens: 1840,
          completionTokens: 420,
          latencyMs: 1650,
          promptSummary: "[REDACTED] context + question, answer with citations",
          completionSummary: "[REDACTED] grounded answer, 3 citations",
          attributes: { temperature: 0.2, max_tokens: 800 },
          startOffsetMs: 400,
        },
      ],
    });

    // 2. Support Assistant conversation (agent): agent + tool + 2 LLM turns
    scenarios.push({
      name: "Support Assistant conversation",
      kind: "conversation",
      status: "ok",
      spans: [
        {
          key: "root",
          spanKind: "AGENT",
          name: "support.assistant",
          promptTokens: 0,
          completionTokens: 0,
          latencyMs: 4200,
          promptSummary: "Multi-turn support conversation",
          completionSummary: "Resolved customer inquiry",
          attributes: { agent: "support-assistant", turns: 2 },
          startOffsetMs: 0,
        },
        {
          key: "turn1",
          parentKey: "root",
          spanKind: "LLM",
          name: "chat.completion.turn1",
          model: gpt4o,
          promptTokens: 780,
          completionTokens: 210,
          latencyMs: 1200,
          promptSummary: "[REDACTED] user asks about billing cycle",
          completionSummary: "[REDACTED] clarifying question",
          attributes: { turn: 1, temperature: 0.3 },
          startOffsetMs: 60,
        },
        {
          key: "tool",
          parentKey: "root",
          spanKind: "TOOL",
          name: "lookup.account",
          promptTokens: 0,
          completionTokens: 0,
          latencyMs: 260,
          promptSummary: "Fetch account plan by id",
          completionSummary: "Account plan resolved",
          attributes: { tool: "account_lookup", cache: "miss" },
          startOffsetMs: 1300,
        },
        {
          key: "turn2",
          parentKey: "root",
          spanKind: "LLM",
          name: "chat.completion.turn2",
          model: gpt4o,
          promptTokens: 1120,
          completionTokens: 340,
          latencyMs: 1500,
          promptSummary: "[REDACTED] answer with plan-specific details",
          completionSummary: "[REDACTED] final resolution",
          attributes: { turn: 2, temperature: 0.3 },
          startOffsetMs: 1650,
        },
      ],
    });

    // 3. Code review agent (agent) — one failing tool + retry
    scenarios.push({
      name: "Code review agent",
      kind: "agent",
      status: "error",
      spans: [
        {
          key: "root",
          spanKind: "AGENT",
          name: "code.review",
          promptTokens: 0,
          completionTokens: 0,
          latencyMs: 5600,
          status: "error",
          errorType: "tool_timeout",
          promptSummary: "Review a pull request diff",
          completionSummary: "Partial review — static analysis timed out",
          attributes: { agent: "code-review", repo: "[REDACTED]" },
          startOffsetMs: 0,
        },
        {
          key: "analyze",
          parentKey: "root",
          spanKind: "TOOL",
          name: "static.analysis",
          promptTokens: 0,
          completionTokens: 0,
          latencyMs: 3000,
          status: "error",
          errorType: "tool_timeout",
          promptSummary: "Run linters over changed files",
          completionSummary: "Timed out after 3s",
          attributes: { tool: "linter", files: 24 },
          startOffsetMs: 80,
        },
        {
          key: "llm",
          parentKey: "root",
          spanKind: "LLM",
          name: "chat.completion",
          model: opus,
          promptTokens: 3200,
          completionTokens: 640,
          latencyMs: 2300,
          promptSummary: "[REDACTED] diff + partial lint output, summarize risks",
          completionSummary: "[REDACTED] review comments on 4 files",
          attributes: { temperature: 0.1, max_tokens: 1500 },
          startOffsetMs: 3200,
        },
      ],
    });

    // 4. Summarization chain (chain) — simple LLM
    scenarios.push({
      name: "Document summarization",
      kind: "chain",
      status: "ok",
      spans: [
        {
          key: "root",
          spanKind: "CHAIN",
          name: "summarize.doc",
          promptTokens: 0,
          completionTokens: 0,
          latencyMs: 1800,
          promptSummary: "Summarize a long document",
          completionSummary: "3-paragraph summary",
          attributes: { pipeline: "map_reduce" },
          startOffsetMs: 0,
        },
        {
          key: "llm",
          parentKey: "root",
          spanKind: "LLM",
          name: "chat.completion",
          model: gpt4oMini,
          promptTokens: 2600,
          completionTokens: 380,
          latencyMs: 1600,
          promptSummary: "[REDACTED] full document text",
          completionSummary: "[REDACTED] concise summary",
          attributes: { temperature: 0.4, max_tokens: 600 },
          startOffsetMs: 60,
        },
      ],
    });

    // 5. Data extraction pipeline (agent) — retriever + tool + llm
    scenarios.push({
      name: "Structured data extraction",
      kind: "agent",
      status: "ok",
      spans: [
        {
          key: "root",
          spanKind: "AGENT",
          name: "extract.entities",
          promptTokens: 0,
          completionTokens: 0,
          latencyMs: 3100,
          promptSummary: "Extract structured fields from a report",
          completionSummary: "JSON entities returned",
          attributes: { agent: "extractor", schema: "invoice" },
          startOffsetMs: 0,
        },
        {
          key: "retrieve",
          parentKey: "root",
          spanKind: "RETRIEVER",
          name: "schema.lookup",
          promptTokens: 0,
          completionTokens: 0,
          latencyMs: 180,
          promptSummary: "Load extraction schema",
          completionSummary: "Schema loaded (12 fields)",
          attributes: { fields: 12 },
          startOffsetMs: 30,
        },
        {
          key: "llm",
          parentKey: "root",
          spanKind: "LLM",
          name: "chat.completion",
          model: sonnet,
          promptTokens: 1500,
          completionTokens: 260,
          latencyMs: 1400,
          promptSummary: "[REDACTED] document + target schema",
          completionSummary: "[REDACTED] structured JSON",
          attributes: { temperature: 0.0, response_format: "json" },
          startOffsetMs: 220,
        },
        {
          key: "validate",
          parentKey: "root",
          spanKind: "TOOL",
          name: "schema.validate",
          promptTokens: 0,
          completionTokens: 0,
          latencyMs: 90,
          promptSummary: "Validate extracted JSON against schema",
          completionSummary: "Valid",
          attributes: { tool: "jsonschema", valid: true },
          startOffsetMs: 1650,
        },
      ],
    });

    // Remaining traces: generated variants to reach ~16, cycling models/kinds.
    const kinds: TraceKind[] = ["chain", "agent", "conversation"];
    const variantNames = [
      "Semantic search assistant",
      "SQL generation agent",
      "Email drafting assistant",
      "Translation chain",
      "Ticket triage agent",
      "Knowledge base chat",
      "Report generation chain",
      "Meeting notes summarizer",
      "Anomaly explanation agent",
      "Changelog summarizer",
      "FAQ answering chain",
    ];
    variantNames.forEach((vName, i) => {
      const model = MODELS[i % MODELS.length];
      const kind = kinds[i % kinds.length];
      const isError = i % 5 === 4; // ~1 in 5 errors
      const promptT = 600 + ((i * 137) % 2200);
      const compT = 120 + ((i * 53) % 500);
      const retLatency = 120 + ((i * 31) % 260);
      const llmLatency = 900 + ((i * 211) % 2000);
      scenarios.push({
        name: vName,
        kind,
        status: isError ? "error" : "ok",
        spans: [
          {
            key: "root",
            spanKind: kind === "agent" ? "AGENT" : "CHAIN",
            name: `${vName.toLowerCase().replace(/[^a-z]+/g, ".")}.run`,
            promptTokens: 0,
            completionTokens: 0,
            latencyMs: retLatency + llmLatency + 120,
            status: isError ? "error" : "ok",
            errorType: isError ? "rate_limited" : "",
            promptSummary: `${vName} request`,
            completionSummary: isError ? "Failed — upstream rate limit" : "Completed",
            attributes: { variant: i, kind },
            startOffsetMs: 0,
          },
          {
            key: "retrieve",
            parentKey: "root",
            spanKind: "RETRIEVER",
            name: "context.fetch",
            promptTokens: 0,
            completionTokens: 0,
            latencyMs: retLatency,
            promptSummary: "Fetch relevant context",
            completionSummary: "Context assembled",
            attributes: { hits: 3 + (i % 4) },
            startOffsetMs: 40,
          },
          {
            key: "llm",
            parentKey: "root",
            spanKind: "LLM",
            name: "chat.completion",
            model,
            promptTokens: promptT,
            completionTokens: isError ? 0 : compT,
            latencyMs: llmLatency,
            status: isError ? "error" : "ok",
            errorType: isError ? "rate_limited" : "",
            promptSummary: "[REDACTED] prompt with assembled context",
            completionSummary: isError ? "" : "[REDACTED] model response",
            attributes: { temperature: 0.2 + (i % 3) * 0.2 },
            startOffsetMs: 40 + retLatency + 20,
          },
        ],
      });
    });

    return scenarios;
  }
}
