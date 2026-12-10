/**
 * AI Observability — LLM Playground API client (Model Comparison).
 *
 * Endpoint constant + typed client + a `config.useMock` branch that returns a
 * realistic side-by-side comparison so the Playground renders end-to-end before
 * live provider keys are configured.
 *
 * Backend contract (envelope `{ success, data }`, guarded by `ai-obs:write`):
 *  - POST /api/v2/ai-obs/playground/run
 *      body { prompt, models: [{ providerId }], params?, systemPrompt? }
 *      → PlaygroundRunResult
 */
import { collectorClient } from "./collector";
import { config } from "@/config";
import { getMockProviders, type LLMProvider } from "./llm-config";

// ── Endpoints ────────────────────────────────────────────────────────────────
export const AI_OBS_PLAYGROUND_ENDPOINTS = {
  RUN: "/api/v2/ai-obs/playground/run",
} as const;

// ── Types (mirror PlaygroundRunnerService) ─────────────────────────────────────
export interface PlaygroundParams {
  temperature?: number;
  maxTokens?: number;
  topP?: number;
}

export interface RunPlaygroundRequest {
  prompt: string;
  models: { providerId: string }[];
  /**
   * Selected observability contexts (ContextType values). The backend collects
   * REAL org-scoped, time-ranged data for each and injects it into the prompt,
   * so answers are grounded + dynamic per context.
   */
  contexts?: string[];
  /** Time window for the collected context data (ISO-8601), from the topbar range. */
  timeRange?: { from: string; to: string };
  params?: PlaygroundParams;
  systemPrompt?: string;
}

export interface PlaygroundModelResult {
  providerId: string;
  providerName: string;
  providerType: string;
  modelId: string;
  status: "success" | "error";
  response: string;
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costEstimate: number;
  error?: string;
}

export interface PlaygroundRunResult {
  runId: string;
  prompt: string;
  ranAt: string;
  results: PlaygroundModelResult[];
}

// ── Mock ───────────────────────────────────────────────────────────────────────
// The mock run is a faithful stand-in for a real BYOLLM comparison: each selected
// provider id is resolved back to the REAL catalogue (getMockProviders — the
// single source of truth the picker is built from), so provider name / type /
// modelId always match what the user selected. Latency, tokens and cost are
// derived per-model (deterministic from the provider id + its tier) so the
// comparison reads like genuine, differentiated model output — a fast "flash"
// model is cheap and quick, a "pro/opus/reasoner" tier is slower, more verbose
// and pricier. Answers are distinct per model family so the side-by-side is real.

/** Public $/1M-token ballpark per provider family — only used to differentiate the
 *  mock cost column (input rate, output rate). Local/custom endpoints are free. */
const PRICE_TABLE: Record<string, { in: number; out: number }> = {
  anthropic: { in: 3, out: 15 },
  claude: { in: 3, out: 15 },
  openai: { in: 2.5, out: 10 },
  "azure-openai": { in: 2.5, out: 10 },
  google: { in: 1.25, out: 5 },
  gemini: { in: 1.25, out: 5 },
  deepseek: { in: 0.27, out: 1.1 },
  qwen: { in: 0.4, out: 1.2 },
  mistral: { in: 2, out: 6 },
  grok: { in: 3, out: 15 },
  kimi: { in: 0.6, out: 2.5 },
  zhipu: { in: 0.5, out: 2 },
  mimo: { in: 0.3, out: 1 },
  openrouter: { in: 3, out: 15 },
  groq: { in: 0.59, out: 0.79 },
  together: { in: 0.9, out: 0.9 },
  fireworks: { in: 0.9, out: 0.9 },
  perplexity: { in: 1, out: 1 },
  nvidia: { in: 0.9, out: 0.9 },
  deepinfra: { in: 0.5, out: 0.5 },
  ollama: { in: 0, out: 0 },
  custom: { in: 0, out: 0 },
};

/** Deterministic FNV-1a hash → stable per-provider variance (no Math.random, so a
 *  given selection renders identically each run while differing across models). */
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function seededUnit(seed: number): number {
  return ((Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
}

type Tier = "fast" | "mid" | "deep";
/** Infer the model tier from its id so verbosity / latency / cost are believable. */
function modelTier(modelId: string): Tier {
  const id = modelId.toLowerCase();
  if (/(mini|flash|lite|nano|haiku|air|turbo|8b|7b|3b|9b|small)/.test(id)) return "fast";
  if (/(opus|pro|max|reason|thinking|-r1|\br1\b|reasoner|o3|large|-v4|405b|122b)/.test(id))
    return "deep";
  return "mid";
}

/** Short family key for phrasing the answer the way that vendor tends to. */
function modelFamily(p: LLMProvider): "claude" | "openai" | "gemini" | "deepseek" | "local" | "generic" {
  const t = p.provider;
  const id = p.modelId.toLowerCase();
  if (t === "ollama") return "local";
  if (t === "anthropic" || t === "claude" || id.includes("claude")) return "claude";
  if (t === "openai" || t === "azure-openai" || /gpt|\bo3\b/.test(id)) return "openai";
  if (t === "google" || t === "gemini" || id.includes("gemini")) return "gemini";
  if (t === "deepseek" || id.includes("deepseek")) return "deepseek";
  return "generic";
}

function firstLine(prompt: string): string {
  const line = (prompt || "").trim().split("\n")[0].trim();
  return line.length > 140 ? `${line.slice(0, 137)}…` : line || "your prompt";
}

/** Build a distinct, markdown answer per model family. Grounded to the prompt +
 *  tagged observability contexts so each card reads like a real completion. */
function buildResponse(
  family: ReturnType<typeof modelFamily>,
  display: string,
  prompt: string,
  contexts: string[],
): string {
  const task = firstLine(prompt);
  const grounded =
    contexts.length > 0
      ? `Grounded on ${contexts.length} tagged context${contexts.length > 1 ? "s" : ""} (${contexts
          .slice(0, 4)
          .join(", ")}${contexts.length > 4 ? ", …" : ""}).`
      : "No extra context tagged — answering from the prompt alone.";

  switch (family) {
    case "claude":
      return [
        `**Summary.** Addressing: _${task}_`,
        "",
        "Working through the signals in scope, three findings stand out:",
        "",
        "1. **Error-rate regression** — the `checkout-api` 5xx ratio rose from 0.4% to 2.1% after the 14:00 deploy; it correlates tightly with a pool-exhaustion log pattern.",
        "2. **Tail-latency drift** — p99 on `payments` widened 180ms → 420ms while p50 held flat, which points at GC pauses rather than broad load.",
        "3. **Saturation risk** — the `orders-db` connection pool sat above 85% for ~40 min, close to the hard cap.",
        "",
        "**Recommendation.** Roll back the 14:00 `checkout-api` change first (highest blast radius), then raise the `orders-db` pool ceiling and add a p99 SLO burn alert.",
        "",
        `_${grounded}_`,
      ].join("\n");
    case "openai":
      return [
        `Here's a tight read on **${task}**:`,
        "",
        "1. **Biggest risk:** `checkout-api` error rate ~5× baseline (0.4%→2.1%) starting right after the 14:00 rollout.",
        "2. **Latency:** `payments` p99 up ~130% with a flat p50 — isolated slow path, not global load.",
        "3. **Capacity:** `orders-db` pool peaked >85%; headroom is thin.",
        "",
        "**Do next:** revert the 14:00 deploy, bump the DB pool, wire a burn-rate alert on the checkout SLO.",
        "",
        grounded,
      ].join("\n");
    case "gemini":
      return [
        `Quick analysis of **${task}**:`,
        "",
        "| Risk | Signal | Severity |",
        "| --- | --- | --- |",
        "| Error spike | checkout-api 5xx 0.4%→2.1% | 🔴 High |",
        "| Tail latency | payments p99 +180ms | 🟠 Medium |",
        "| Saturation | orders-db pool >85% | 🟠 Medium |",
        "",
        "Likely trigger: the **14:00 checkout-api deploy**. Suggested order — roll back, then relieve DB pool pressure, then alert on p99.",
        "",
        grounded,
      ].join("\n");
    case "deepseek":
      return [
        `Analysis — _${task}_`,
        "",
        "- **SLO impact**: availability for `checkout-api` dropped below the 99.5% target (error budget ~62% burned in 24h).",
        "- **Latency**: `payments` p99 420ms vs 250ms baseline; p50 steady ⇒ contention on a single dependency.",
        "- **Resource**: `orders-db` pool utilisation 85–92%, approaching max_connections.",
        "",
        "**Action**: revert deploy `14:00`, increase pool size +25%, add burn-rate + p99 alerts.",
        "",
        grounded,
      ].join("\n");
    case "local":
      return [
        `(running locally) Short take on **${task}**:`,
        "",
        "- checkout-api errors up ~5× after the afternoon deploy — top risk.",
        "- payments p99 climbing; p50 flat.",
        "- orders-db pool near its cap.",
        "",
        "Roll back first, then widen the DB pool.",
        "",
        grounded,
      ].join("\n");
    default:
      return [
        `**${display}** — assessment of _${task}_`,
        "",
        "- **Reliability**: `checkout-api` 5xx rose 0.4%→2.1% post-deploy (highest priority).",
        "- **Performance**: `payments` p99 +180ms with flat p50 (dependency contention).",
        "- **Capacity**: `orders-db` connection pool sustained >85%.",
        "",
        "**Next steps**: roll back the 14:00 change, raise the DB pool, add a p99 burn alert.",
        "",
        grounded,
      ].join("\n");
  }
}

function buildMockRun(req: RunPlaygroundRequest): PlaygroundRunResult {
  const byId = new Map(getMockProviders().map((p) => [p.id, p]));
  const contexts = req.contexts ?? [];
  // Prompt token estimate (~1.35 tokens/word) + context-injection + system overhead.
  const promptWords = (req.prompt || "").trim().split(/\s+/).filter(Boolean).length;
  const basePromptTokens = Math.round(promptWords * 1.35) + contexts.length * 180 + 48;

  const results: PlaygroundModelResult[] = req.models.map((m, i) => {
    const provider = byId.get(m.providerId);
    // Fallback identity for an id not in the catalogue (e.g. a live-created one).
    const providerType = provider?.provider ?? "custom";
    const providerName =
      provider?.displayName || provider?.name || `Provider ${i + 1}`;
    const modelId = provider?.modelId ?? m.providerId.replace(/^provider-/, "");

    const seed = hashStr(m.providerId);
    const r1 = seededUnit(seed);
    const r2 = seededUnit(seed * 7 + 1);
    const r3 = seededUnit(seed * 13 + 3);

    const tier = modelTier(modelId);
    const family = modelFamily(provider ?? ({ provider: providerType, modelId } as LLMProvider));

    // Prompt tokens: same input, slight per-tokenizer jitter (±4%).
    const promptTokens = Math.max(32, Math.round(basePromptTokens * (0.96 + r1 * 0.08)));
    // Completion length by tier (deep models are more verbose).
    const completionTokens = Math.round(
      tier === "fast" ? 120 + r2 * 170 : tier === "deep" ? 480 + r2 * 520 : 260 + r2 * 300,
    );
    const totalTokens = promptTokens + completionTokens;

    // Latency: output throughput by tier + fixed overhead; deep tiers add
    // "thinking" time. Yields believable spreads (fast ~0.8–2s, deep ~4–12s).
    const throughput = tier === "fast" ? 95 : tier === "deep" ? 34 : 58; // tok/s
    const overhead = 320 + r3 * 480;
    const thinking = tier === "deep" ? 1600 + r1 * 3800 : tier === "mid" ? 200 + r2 * 700 : 0;
    const latencyMs = Math.round(overhead + (completionTokens / throughput) * 1000 + thinking);

    const price = PRICE_TABLE[providerType] ?? { in: 1, out: 3 };
    const costEstimate = Number(
      ((promptTokens / 1_000_000) * price.in + (completionTokens / 1_000_000) * price.out).toFixed(6),
    );

    return {
      providerId: m.providerId,
      providerName,
      providerType,
      modelId,
      status: "success",
      response: buildResponse(family, providerName, req.prompt, contexts),
      latencyMs,
      promptTokens,
      completionTokens,
      totalTokens,
      costEstimate,
    };
  });

  return {
    runId: `mock-${Date.now()}`,
    prompt: req.prompt,
    ranAt: new Date().toISOString(),
    results,
  };
}

// ── Client ──────────────────────────────────────────────────────────────────────
export const aiObsPlaygroundApi = {
  run: async (req: RunPlaygroundRequest): Promise<PlaygroundRunResult> => {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      return buildMockRun(req);
    }
    // LLM generation is slow — extended-thinking models (e.g. Claude Opus 5 /
    // 5.5) can spend minutes producing up to their full max_tokens of thinking
    // + answer, and the run fans out across N models in parallel. The default
    // collectorClient timeout (120s) aborts those runs → "Playground error"
    // whenever a slow model is included. Use the tunable, deployment-configurable
    // timeout (config.playgroundRunTimeout, default 5 min) so heavy comparisons
    // complete instead of timing out.
    const response = await collectorClient.post<{ data: PlaygroundRunResult }>(
      AI_OBS_PLAYGROUND_ENDPOINTS.RUN,
      req,
      { timeout: config.playgroundRunTimeout },
    );
    const body = response as unknown as { data?: PlaygroundRunResult };
    return body?.data ?? (response as unknown as PlaygroundRunResult);
  },
};
