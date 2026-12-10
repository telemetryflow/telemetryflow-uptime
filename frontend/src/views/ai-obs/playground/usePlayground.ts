/**
 * usePlayground — owns ALL state/data logic for the LLM Playground (Model
 * Comparison) PLUS the AI-Assistant-style workspace capabilities requested for
 * the "Prompt & Models" section: multi-tab, per-tab context tagging, run
 * history (persisted), and export.
 *
 * IMPORTANT: this workspace is a SEPARATE space from the Ask-TFO-Assistant chat
 * (it deliberately does NOT touch `useLLMStore`). It reuses shared presentational
 * components (ContextTagPicker, TfoMarkdownView, chat-export) but keeps its own
 * isolated state + its own localStorage key.
 *
 * Everything derived here comes from REAL responses (or the api-client mock in
 * mock mode) — no fabrication in the view layer. Each RUN stays a comparison of
 * N models (unchanged behaviour); tabs/history/export snapshot those runs.
 */
import { computed, onMounted, ref, watch } from "vue";
import { useMessage } from "naive-ui";
import { useAppStore } from "@/store/app";
import { useI18n } from "vue-i18n";
import { config } from "@/config";
import { llmConfigApi, type LLMProvider } from "@/api/llm-config";
import {
  aiObsPlaygroundApi,
  type PlaygroundModelResult,
  type PlaygroundRunResult,
} from "@/api/ai-obs-playground";
import type { ContextType } from "@/types/llm";
import { PROVIDER_TYPES } from "@/types/llm";
import { getContextLabel } from "@/constants/ai-contexts";
import { getTaggableContexts } from "@/constants/ai-contexts";
import { downloadMarkdown, downloadWordDoc, downloadRtf } from "@/utils/chat-export";

const HISTORY_KEY = "tfo:playground:history";

/**
 * Deterministic seed run (mock mode) — a BYOLLM comparison across the three
 * current seed-catalog flagships so the Playground opens with populated grid /
 * chart / table instead of an empty state. Fixed values → stable snapshots.
 */
function buildSeedRun(): PlaygroundRunResult {
  const prompt =
    "Explain the API latency spike on the TelemetryFlow payments service over the last hour and what likely caused it.";
  const results: PlaygroundModelResult[] = [
    {
      providerId: "provider-anthropic-claude-opus-4-8",
      providerName: "Anthropic Claude Opus 4.8",
      providerType: "anthropic",
      modelId: "claude-opus-4-8",
      status: "success",
      response:
        "**Payments latency spike — root cause**\n\nThe `payments` service p99 widened from 240ms to 420ms between 09:12–09:27 UTC while p50 stayed flat (~45ms). A flat p50 with a p99 tail points at **GC pauses / connection-pool saturation**, not broad load.\n\n- Throughput was steady (~1.2k req/s), ruling out a traffic surge.\n- The spike aligns with a Postgres connection-pool exhaustion event (pool max 20, 20/20 in use for 9 min).\n\n**Recommendation:** raise the pool ceiling and add a circuit breaker on the checkout→payments call.",
      latencyMs: 1840,
      promptTokens: 318,
      completionTokens: 192,
      totalTokens: 510,
      costEstimate: 0.0081,
    },
    {
      providerId: "provider-openai-gpt-6-astra",
      providerName: "OpenAI GPT-6 Astra",
      providerType: "openai",
      modelId: "gpt-6-astra",
      status: "success",
      response:
        "The latency increase on **payments** is concentrated in the tail (p99 +180ms) with p50 unchanged. Most probable cause is **downstream contention** — the DB connection pool hit its ceiling at 09:14 UTC. Mitigations: increase pool size, add read-replica routing for the balance lookup, and set a 300ms timeout with retry budget.",
      latencyMs: 2110,
      promptTokens: 318,
      completionTokens: 148,
      totalTokens: 466,
      costEstimate: 0.0069,
    },
    {
      providerId: "provider-google-gemini-3-8-flash",
      providerName: "Google Gemini 3.8 Flash",
      providerType: "google",
      modelId: "gemini-3.8-flash",
      status: "success",
      response:
        "p99 on payments rose ~75% for ~15 min; p50 flat → tail-only regression. Correlates with a connection-pool saturation window. Suggest: bump pool, add backpressure, and alert on pool-utilization > 85%.",
      latencyMs: 920,
      promptTokens: 318,
      completionTokens: 96,
      totalTokens: 414,
      costEstimate: 0.0012,
    },
  ];
  return {
    runId: "mock-seed-payments-latency",
    prompt,
    ranAt: "2026-11-26T09:30:00.000Z",
    results,
  };
}
const HISTORY_LIMIT = 50;

/**
 * Max models per comparison run — mirrors the backend cap
 * (@ArrayMaxSize(8) on RunPlaygroundDto.models). Single source of truth for
 * both the composer selection cap and the run-payload safety clamp.
 */
export const PLAYGROUND_MAX_MODELS = 8;

export interface PlaygroundTab {
  id: string;
  title: string;
  prompt: string;
  selectedProviderIds: string[];
  contexts: ContextType[];
  run: PlaygroundRunResult | null;
  running: boolean;
}

export interface PlaygroundHistoryEntry {
  id: string;
  at: string; // ISO timestamp
  title: string;
  prompt: string;
  models: string[];
  contexts: ContextType[];
  run: PlaygroundRunResult;
}

const uid = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function makeTab(index: number, title?: string): PlaygroundTab {
  return {
    id: uid(),
    title: title ?? `Comparison ${index}`,
    prompt: "",
    selectedProviderIds: [],
    contexts: [],
    run: null,
    running: false,
  };
}

function loadHistory(): PlaygroundHistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PlaygroundHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

function saveHistory(entries: PlaygroundHistoryEntry[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, HISTORY_LIMIT)));
  } catch {
    /* private mode / quota — history is a best-effort convenience */
  }
}

export function usePlayground() {
  const { t } = useI18n();
  const message = useMessage();
  const appStore = useAppStore();

  const providers = ref<LLMProvider[]>([]);
  const providersLoading = ref(false);

  // ── Tabs (own isolated state) ────────────────────────────────────────────────
  let tabSeq = 1;
  const tabs = ref<PlaygroundTab[]>([makeTab(tabSeq)]);
  // In mock mode seed the first tab with a sample comparison run so the page
  // opens showing real data (grid/chart/table) instead of an empty state.
  if (config.useMock) {
    const seeded = buildSeedRun();
    tabs.value[0].prompt = seeded.prompt;
    tabs.value[0].run = seeded;
    tabs.value[0].title = "Payments latency insight";
  }
  const activeTabId = ref<string>(tabs.value[0].id);
  const activeTab = computed<PlaygroundTab>(
    () => tabs.value.find((tb) => tb.id === activeTabId.value) ?? tabs.value[0],
  );

  function newTab(): void {
    tabSeq += 1;
    const tab = makeTab(tabSeq);
    tabs.value.push(tab);
    activeTabId.value = tab.id;
  }
  function selectTab(id: string): void {
    if (tabs.value.some((tb) => tb.id === id)) activeTabId.value = id;
  }
  function closeTab(id: string): void {
    const idx = tabs.value.findIndex((tb) => tb.id === id);
    if (idx === -1) return;
    tabs.value.splice(idx, 1);
    if (tabs.value.length === 0) {
      tabSeq += 1;
      tabs.value.push(makeTab(tabSeq));
      activeTabId.value = tabs.value[0].id;
    } else if (activeTabId.value === id) {
      activeTabId.value = tabs.value[Math.max(0, idx - 1)].id;
    }
  }

  // ── Active-tab proxies (keep the existing composer bindings working) ──────────
  const prompt = computed<string>({
    get: () => activeTab.value.prompt,
    set: (v) => (activeTab.value.prompt = v),
  });
  const selectedProviderIds = computed<string[]>({
    get: () => activeTab.value.selectedProviderIds,
    set: (v) => (activeTab.value.selectedProviderIds = v),
  });
  const contexts = computed<ContextType[]>({
    get: () => activeTab.value.contexts,
    set: (v) => (activeTab.value.contexts = v),
  });
  const running = computed<boolean>(() => activeTab.value.running);
  const run = computed<PlaygroundRunResult | null>(() => activeTab.value.run);

  /**
   * Active BYOLLM providers → multi-select options: sorted ASCENDING by provider
   * name (then model), each carrying its official provider icon for the picker.
   */
  const providerOptions = computed(() =>
    providers.value
      .filter((p) => p.enabled)
      .map((p) => ({
        label: `${p.displayName || p.name} · ${p.modelId}`,
        value: p.id,
        icon:
          PROVIDER_TYPES[p.provider as keyof typeof PROVIDER_TYPES]?.icon ||
          "carbon:machine-learning-model",
        provider: p.provider,
      }))
      .sort(
        (a, b) =>
          a.provider.localeCompare(b.provider) || a.label.localeCompare(b.label),
      ),
  );

  /** Taggable contexts for the picker (Observability catalogue + general). */
  const contextOptions = computed(() => getTaggableContexts());

  const results = computed<PlaygroundModelResult[]>(() => run.value?.results ?? []);

  const canRun = computed(
    () =>
      !activeTab.value.running &&
      activeTab.value.prompt.trim().length > 0 &&
      activeTab.value.selectedProviderIds.length > 0,
  );

  // ── Comparison stat row (4 cards, real derived data from the active tab) ──────
  const stats = computed(() => {
    const ok = results.value.filter((r) => r.status === "success");
    const fastest = ok.length
      ? ok.reduce((a, b) => (b.latencyMs < a.latencyMs ? b : a))
      : null;
    const cheapest = ok.length
      ? ok.reduce((a, b) => (b.costEstimate < a.costEstimate ? b : a))
      : null;
    const totalCost = ok.reduce((sum, r) => sum + r.costEstimate, 0);
    return {
      modelsCompared: results.value.length,
      fastestModel: fastest?.modelId ?? "—",
      fastestLatencyMs: fastest?.latencyMs ?? 0,
      cheapestModel: cheapest?.modelId ?? "—",
      totalCost,
    };
  });

  async function loadProviders() {
    providersLoading.value = true;
    try {
      const res = await llmConfigApi.list();
      providers.value = res.data;
    } catch {
      message.error(t("aiObsPlayground.errors.loadProviders"));
    } finally {
      providersLoading.value = false;
    }
  }

  /** Build a real system prompt from the tagged contexts (steers the models). */
  function buildSystemPrompt(cx: ContextType[]): string | undefined {
    if (!cx.length) return undefined;
    const labels = cx.map((c) => getContextLabel(c)).filter(Boolean);
    if (!labels.length) return undefined;
    return t("aiObsPlayground.controls.contextSystemPrompt", {
      contexts: labels.join(", "),
    });
  }

  // ── History (persisted, isolated from AI-Assistant) ──────────────────────────
  const history = ref<PlaygroundHistoryEntry[]>(loadHistory());
  watch(history, (h) => saveHistory(h), { deep: true });

  function pushHistory(tab: PlaygroundTab, result: PlaygroundRunResult): void {
    const firstLine = tab.prompt.trim().split("\n")[0].slice(0, 60);
    history.value.unshift({
      id: uid(),
      at: new Date().toISOString(),
      title: firstLine || tab.title,
      prompt: tab.prompt,
      models: [...tab.selectedProviderIds],
      contexts: [...tab.contexts],
      run: result,
    });
    if (history.value.length > HISTORY_LIMIT)
      history.value = history.value.slice(0, HISTORY_LIMIT);
  }

  function clearHistory(): void {
    history.value = [];
  }

  /** Open a past run in a NEW tab (does not overwrite the current tab). */
  function restoreFromHistory(entryId: string): void {
    const entry = history.value.find((e) => e.id === entryId);
    if (!entry) return;
    tabSeq += 1;
    const tab: PlaygroundTab = {
      id: uid(),
      title: entry.title || `Comparison ${tabSeq}`,
      prompt: entry.prompt,
      selectedProviderIds: [...entry.models],
      contexts: [...entry.contexts],
      run: entry.run,
      running: false,
    };
    tabs.value.push(tab);
    activeTabId.value = tab.id;
  }

  async function runComparison() {
    const tab = activeTab.value;
    if (!canRun.value) return;
    tab.running = true;
    try {
      const result = await aiObsPlaygroundApi.run({
        prompt: tab.prompt.trim(),
        // Safety clamp: the backend rejects > PLAYGROUND_MAX_MODELS (@ArrayMaxSize(8))
        // with a 400. The composer already caps selection; this guards
        // history-restore / programmatic paths.
        models: tab.selectedProviderIds
          .slice(0, PLAYGROUND_MAX_MODELS)
          .map((providerId) => ({ providerId })),
        // Send the selected contexts + topbar time window so the backend injects
        // REAL, org-scoped data for each — the output is grounded and changes with
        // the selected context. systemPrompt stays as an optional focus hint.
        contexts: [...tab.contexts],
        timeRange: {
          from: new Date(appStore.globalTimeRange.start).toISOString(),
          to: new Date(appStore.globalTimeRange.end).toISOString(),
        },
        systemPrompt: buildSystemPrompt(tab.contexts),
      });
      tab.run = result;
      // Title the tab from its prompt once it has content.
      if (tab.title.startsWith("Comparison") && tab.prompt.trim()) {
        tab.title = tab.prompt.trim().split("\n")[0].slice(0, 40);
      }
      pushHistory(tab, result);
    } catch {
      message.error(t("aiObsPlayground.errors.run"));
    } finally {
      tab.running = false;
    }
  }

  // ── Export the active run (Markdown) ─────────────────────────────────────────
  function activeRunToMarkdown(): string | null {
    const r = activeTab.value.run;
    if (!r) return null;
    const cx = activeTab.value.contexts.map((c) => getContextLabel(c)).join(", ");
    const lines: string[] = [
      `# ${t("aiObsPlayground.export.title")}`,
      "",
      `**${t("aiObsPlayground.export.ranAt")}:** ${new Date(r.ranAt).toLocaleString()}`,
      cx ? `**${t("aiObsPlayground.export.contexts")}:** ${cx}` : "",
      "",
      `## ${t("aiObsPlayground.export.prompt")}`,
      "",
      r.prompt,
      "",
    ].filter((l) => l !== "");
    for (const m of r.results) {
      lines.push(`## ${m.modelId || m.providerName}`);
      lines.push(
        `_${t("aiObsPlayground.result.latency")}: ${m.latencyMs} ms · ` +
          `${t("aiObsPlayground.result.tokens")}: ${m.totalTokens} · ` +
          `${t("aiObsPlayground.result.cost")}: $${m.costEstimate.toFixed(6)}_`,
      );
      lines.push("");
      lines.push(m.status === "error" ? `> ${m.error ?? "error"}` : m.response);
      lines.push("");
    }
    return lines.join("\n");
  }

  function exportBaseName(): string {
    return `playground-${(activeTab.value.title || "run").replace(/\s+/g, "-")}`;
  }

  function exportActiveMarkdown(): void {
    const md = activeRunToMarkdown();
    if (!md) return void message.warning(t("aiObsPlayground.export.nothing"));
    downloadMarkdown(md, exportBaseName());
  }

  function exportActiveDoc(): void {
    const md = activeRunToMarkdown();
    if (!md) return void message.warning(t("aiObsPlayground.export.nothing"));
    downloadWordDoc(md, exportBaseName(), t("aiObsPlayground.export.title"));
  }

  function exportActiveRtf(): void {
    const md = activeRunToMarkdown();
    if (!md) return void message.warning(t("aiObsPlayground.export.nothing"));
    downloadRtf(md, exportBaseName());
  }

  function exportActiveJson(): void {
    const r = activeTab.value.run;
    if (!r) {
      message.warning(t("aiObsPlayground.export.nothing"));
      return;
    }
    try {
      const blob = new Blob(
        [JSON.stringify({ contexts: activeTab.value.contexts, ...r }, null, 2)],
        { type: "application/json" },
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `playground-${(activeTab.value.title || "run").replace(/\s+/g, "-")}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      message.error(t("aiObsPlayground.export.failed"));
    }
  }

  onMounted(loadProviders);

  return {
    // catalogue
    providerOptions,
    providersLoading,
    contextOptions,
    // active-tab bindings (composer)
    prompt,
    selectedProviderIds,
    contexts,
    running,
    canRun,
    results,
    stats,
    run,
    runComparison,
    // tabs
    tabs,
    activeTabId,
    activeTab,
    newTab,
    selectTab,
    closeTab,
    // history
    history,
    restoreFromHistory,
    clearHistory,
    // export
    exportActiveMarkdown,
    exportActiveJson,
    exportActiveDoc,
    exportActiveRtf,
  };
}
