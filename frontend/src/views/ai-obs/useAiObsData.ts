/**
 * useAiObsData — owns ALL state/data logic for the AI-Observability pages.
 *
 *  - Overview stat fetching (/api/v2/ai-obs/overview)
 *  - LLM traces list fetching (/api/v2/ai-obs/traces) + client filter state
 *  - Stat-panel cards via useStatPanelsFromRegistry (LLM20010–LLM20017)
 *  - Global auto-refresh wired to useAppStore().refreshInterval
 *
 * The flame page composes this (for stats + list) with useAiObsFlame (for the
 * selected-trace spans / flamegraph), mirroring the APM split.
 */
import { computed, ref, onMounted, onUnmounted, watch } from "vue";
import { useAppStore } from "@/store";
import { useAiObsTimeRange } from "./useAiObsTimeRange";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { TFO_PAGE_SIZES } from "@/platform";
import { aiObsApi, type AiObsOverview, type LlmTrace } from "@/api/ai-obs";
import { llmApi } from "@/api/llm";

// Trace fetch limit — aligned to the global datatable page-size config (the
// largest rows-per-page option), NOT a magic number, so the client-paginated
// traces table can page through its full configured range. Backend hard-limits
// well above this, so it is never the cap.
const TRACES_FETCH_LIMIT = Math.max(...TFO_PAGE_SIZES);

export interface AiObsFilterState {
  search: string;
  status: string; // "" | "ok" | "error"
  model: string; // "" | model id
}

export function useAiObsData() {
  const appStore = useAppStore();
  // AI-Obs trace window (widens the too-narrow 15m global default to 24h on first
  // entry; honors any explicit user choice). Shared with the trace detail page.
  const { fromTime, toTime } = useAiObsTimeRange();

  const loading = ref(false);
  const overview = ref<AiObsOverview>({
    traceCount: 0,
    spanCount: 0,
    errorRate: 0,
    p95LatencyMs: 0,
    totalTokens: 0,
    totalCost: 0,
    modelCount: 0,
  });
  const traces = ref<LlmTrace[]>([]);

  // Models from the org's BYOLLM provider catalog (active providers only).
  // Fetched once on mount so the "AI Models" filter is populated even when there
  // is no trace data yet. Fails soft: on error the union falls back to the
  // trace-derived models below.
  const catalogModels = ref<string[]>([]);

  const filterState = ref<AiObsFilterState>({ search: "", status: "", model: "" });

  // The model dropdown MUST mirror the models ENABLED in AI-Assistant (the
  // org's active BYOLLM providers) — the same catalog the AI-Assistant / Playground
  // select from — so AI-Observability and AI-Assistant stay in sync. We therefore
  // drive the options from the active-provider catalog, NOT from whatever models
  // happen to appear in the loaded traces (which could list a model that was since
  // disabled, or miss an enabled model that has no traces yet). Trace-derived
  // models are used ONLY as a fail-soft fallback when the catalog can't be loaded,
  // so the filter is never empty.
  const modelOptions = computed(() => {
    if (catalogModels.value.length > 0) return [...catalogModels.value].sort();
    const set = new Set<string>();
    for (const t of traces.value) for (const m of t.models) set.add(m);
    return [...set].sort();
  });

  const filteredTraces = computed(() => {
    const { search, status, model } = filterState.value;
    const q = search.trim().toLowerCase();
    return traces.value.filter((t) => {
      if (status && t.status !== status) return false;
      // Match the dominant (root) model OR any model enriched from the trace's
      // spans. The enriched `models[]` array can be empty if a trace's spans
      // carry no model_id, so falling back to rootModel keeps the filter honest
      // instead of dropping every row.
      if (model && t.rootModel !== model && !t.models.includes(model)) return false;
      if (q) {
        const hay = `${t.traceId} ${t.rootModel} ${t.rootOperation} ${t.models.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  // Distinct models actually seen in the loaded traces — used for the modelCount
  // stat fallback so it reflects real activity, not the full BYOLLM catalog.
  const traceModelCount = computed(() => {
    const set = new Set<string>();
    for (const t of traces.value) for (const m of t.models) set.add(m);
    return set.size;
  });

  // ── Stat panels (8 cards, real data + guaranteed non-empty fallback) ──────────
  const avgSpansPerTrace = computed(() =>
    overview.value.traceCount > 0
      ? Math.round(overview.value.spanCount / overview.value.traceCount)
      : 0,
  );

  const statCards = useStatPanelsFromRegistry(
    [
      "LLM20010",
      "LLM20011",
      "LLM20012",
      "LLM20013",
      "LLM20014",
      "LLM20015",
      "LLM20016",
      "LLM20017",
    ],
    {
      LLM20010: computed(() => overview.value.traceCount || traces.value.length),
      LLM20011: computed(
        () =>
          overview.value.spanCount ||
          traces.value.reduce((a, t) => a + t.spanCount, 0),
      ),
      LLM20012: computed(() => Math.round(overview.value.errorRate * 1000) / 10),
      LLM20013: computed(() => overview.value.p95LatencyMs),
      LLM20014: computed(
        () =>
          overview.value.totalTokens ||
          traces.value.reduce((a, t) => a + t.totalTokens, 0),
      ),
      LLM20015: computed(
        () =>
          overview.value.totalCost ||
          Number(traces.value.reduce((a, t) => a + t.totalCost, 0).toFixed(2)),
      ),
      LLM20016: computed(() => overview.value.modelCount || traceModelCount.value),
      LLM20017: avgSpansPerTrace,
    },
    {},
    { sizeOverride: "default" },
  );

  const mappedStatCards = computed(() =>
    statCards.value.map((c: any) => ({
      ...c,
      label: c.label ?? c.title,
      accent: c.accent ?? c.color,
      icon: (c.icon ?? "").replace(/^carbon:/, ""),
    })),
  );

  // ── Fetch ─────────────────────────────────────────────────────────────────────
  async function refresh() {
    loading.value = true;
    try {
      const from = fromTime.value.getTime();
      const to = toTime.value.getTime();
      const { search, status, model } = filterState.value;
      const [ov, list] = await Promise.all([
        aiObsApi.getOverview(from, to),
        // Push the active filter to the backend so model/status/search apply
        // across the WHOLE dataset (the backend filters model via a span
        // subquery), not just the client-loaded page. The model dropdown is
        // populated from the BYOLLM catalog too, so a catalog-only model would
        // otherwise match nothing client-side. Client-side filteredTraces stays
        // as an instant refinement before Apply re-fetches.
        aiObsApi.getTraces({
          from,
          to,
          limit: TRACES_FETCH_LIMIT,
          search: search.trim() || undefined,
          status: status || undefined,
          model: model || undefined,
        }),
      ]);
      overview.value = ov;
      traces.value = list.data;
    } finally {
      loading.value = false;
    }
  }

  // Load the BYOLLM catalog once so the model filter is populated independent of
  // trace data. Fail-soft: on any error keep catalogModels empty (union falls
  // back to trace-derived models).
  async function loadCatalogModels() {
    try {
      const res = await llmApi.listProviders({ isActive: true });
      const ids = res.items
        .filter((p) => p.isActive)
        .map((p) => p.modelId)
        .filter((id): id is string => Boolean(id));
      catalogModels.value = [...new Set(ids)].sort();
    } catch {
      catalogModels.value = [];
    }
  }

  function handleFilterUpdate(next: Partial<AiObsFilterState>) {
    filterState.value = { ...filterState.value, ...next };
  }

  // Apply re-runs the fetch with the current filter state (list is filtered
  // client-side and stays reactive). Refresh resets the filter to defaults and
  // reloads the data.
  function applyFilters() {
    void refresh();
  }
  function resetFilters() {
    filterState.value = { search: "", status: "", model: "" };
    void refresh();
  }

  // ── Global auto-refresh ─────────────────────────────────────────────────────
  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void refresh(), appStore.refreshInterval);
    }
  }

  onMounted(() => {
    void refresh();
    void loadCatalogModels();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, startTimer);
  watch([fromTime, toTime], () => void refresh());

  return {
    loading,
    overview,
    traces,
    filteredTraces,
    filterState,
    modelOptions,
    mappedStatCards,
    refresh,
    handleFilterUpdate,
    applyFilters,
    resetFilters,
  };
}
