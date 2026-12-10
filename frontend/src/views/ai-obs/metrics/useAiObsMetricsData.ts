/**
 * useAiObsMetricsData — owns ALL state/data logic for the AI Observability
 * Metrics Dashboard (LLM Metrics Dashboard).
 *
 *  - Fetches all six /api/v2/ai-obs/metrics/* endpoints in parallel
 *  - Time window from a local range filter (defaults to the global topbar time
 *    range) + a bucket-interval (intervalSec) filter, with Apply/Refresh
 *  - Global auto-refresh wired to useAppStore().refreshInterval
 *
 * Everything derived here comes from REAL responses (or the api-client mock in
 * mock mode) — no fabrication in the view layer.
 */
import { computed, ref, onMounted, onUnmounted, watch } from "vue";
import { useAppStore } from "@/store";
import { useTimeRangeStore } from "@/platform/stores/time-range";
import { storeToRefs } from "pinia";
import {
  aiObsMetricsApi,
  type AiObsTimeseriesBucket,
  type AiObsModelBreakdown,
  type AiObsTokenDetails,
  type AiObsAnnotationScores,
  type AiObsAttributeCardinality,
  type AiObsAnomalies,
} from "@/api/ai-obs-metrics";

/** Selectable bucket widths (seconds). */
export const INTERVAL_OPTIONS = [
  { labelKey: "aiObsMetrics.filter.interval1m", value: 60 },
  { labelKey: "aiObsMetrics.filter.interval5m", value: 300 },
  { labelKey: "aiObsMetrics.filter.interval1h", value: 3600 },
  { labelKey: "aiObsMetrics.filter.interval6h", value: 21600 },
  { labelKey: "aiObsMetrics.filter.interval1d", value: 86400 },
] as const;

/** Selectable time-range spans (ms). 0 = follow the global topbar range. */
export const RANGE_OPTIONS = [
  { labelKey: "aiObsMetrics.filter.rangeGlobal", value: 0 },
  { labelKey: "aiObsMetrics.filter.range1h", value: 3_600_000 },
  { labelKey: "aiObsMetrics.filter.range6h", value: 21_600_000 },
  { labelKey: "aiObsMetrics.filter.range24h", value: 86_400_000 },
  { labelKey: "aiObsMetrics.filter.range7d", value: 604_800_000 },
] as const;

export interface MetricsFilterState {
  /** Range span in ms; 0 = follow global topbar range. */
  rangeMs: number;
  /** Bucket width in seconds. */
  intervalSec: number;
}

export function useAiObsMetricsData() {
  const appStore = useAppStore();
  const timeRangeStore = useTimeRangeStore();
  const { fromTime, toTime } = storeToRefs(timeRangeStore);

  const loading = ref(false);

  const timeseries = ref<AiObsTimeseriesBucket[]>([]);
  const models = ref<AiObsModelBreakdown>({ byCost: [], byTokens: [] });
  const tokenDetails = ref<AiObsTokenDetails>({
    prompt: { total: 0, cached: 0, audio: 0, uncached: 0 },
    completion: { total: 0, reasoning: 0, audio: 0, text: 0 },
  });
  const annotationScores = ref<AiObsAnnotationScores>({
    span: [],
    trace: [],
    session: [],
    evalScores: [],
  });
  const cardinality = ref<AiObsAttributeCardinality>({
    tableName: "llm_spans",
    attributes: [],
    totalUniqEstimate: 0,
    hasProfileData: false,
  });
  const anomalies = ref<AiObsAnomalies>({ anomalies: [], priorFrom: 0, priorTo: 0 });

  // Applied filter (drives the fetch) + draft filter (edited in the UI, committed
  // on Apply). Defaults: follow global range, 1h buckets.
  const appliedFilter = ref<MetricsFilterState>({ rangeMs: 0, intervalSec: 3600 });
  const draftFilter = ref<MetricsFilterState>({ ...appliedFilter.value });

  function resolveWindow(): { from: number; to: number; intervalSec: number } {
    const { rangeMs, intervalSec } = appliedFilter.value;
    if (rangeMs > 0) {
      const to = Date.now();
      return { from: to - rangeMs, to, intervalSec };
    }
    return { from: fromTime.value.getTime(), to: toTime.value.getTime(), intervalSec };
  }

  // ── Derived stat-row values (8 cards, real data) ────────────────────────────
  const totals = computed(() => {
    const b = timeseries.value;
    const sum = (k: keyof AiObsTimeseriesBucket) => b.reduce((a, x) => a + (x[k] as number), 0);
    const traceCount = sum("traceCount");
    const costUsd = sum("costUsd");
    const promptTokens = sum("promptTokens");
    const completionTokens = sum("completionTokens");
    const llmSpanCount = sum("llmSpanCount");
    const llmErrorCount = sum("llmErrorCount");
    const toolSpanCount = sum("toolSpanCount");
    const toolErrorCount = sum("toolErrorCount");
    const p95 = b.length ? Math.max(...b.map((x) => x.latencyP95)) : 0;
    return {
      traceCount,
      p95LatencyMs: p95,
      costUsd,
      totalTokens: promptTokens + completionTokens,
      llmErrorRate: llmSpanCount > 0 ? (llmErrorCount / llmSpanCount) * 100 : 0,
      toolErrorRate: toolSpanCount > 0 ? (toolErrorCount / toolSpanCount) * 100 : 0,
    };
  });

  const modelCount = computed(() => {
    const set = new Set<string>();
    for (const m of models.value.byCost) set.add(m.modelId);
    for (const m of models.value.byTokens) set.add(m.modelId);
    return set.size;
  });

  const topCostModel = computed(() => models.value.byCost[0]?.modelId ?? "—");

  // ── Fetch ───────────────────────────────────────────────────────────────────
  async function refresh() {
    loading.value = true;
    try {
      const w = resolveWindow();
      const [ts, md, td, ann, card, ano] = await Promise.all([
        aiObsMetricsApi.getTimeseries(w),
        aiObsMetricsApi.getModelBreakdown({ ...w, limit: 10 }),
        aiObsMetricsApi.getTokenDetails(w),
        aiObsMetricsApi.getAnnotationScores(w),
        aiObsMetricsApi.getAttributeCardinality(w),
        aiObsMetricsApi.getAnomalies(w),
      ]);
      timeseries.value = ts;
      models.value = md;
      tokenDetails.value = td;
      annotationScores.value = ann;
      cardinality.value = card;
      anomalies.value = ano;
    } finally {
      loading.value = false;
    }
  }

  function updateFilter(next: Partial<MetricsFilterState>) {
    draftFilter.value = { ...draftFilter.value, ...next };
  }

  function applyFilters() {
    appliedFilter.value = { ...draftFilter.value };
    void refresh();
  }

  function resetFilters() {
    draftFilter.value = { rangeMs: 0, intervalSec: 3600 };
    appliedFilter.value = { ...draftFilter.value };
    void refresh();
  }

  // ── Global auto-refresh ───────────────────────────────────────────────────────
  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void refresh(), appStore.refreshInterval);
    }
  }

  onMounted(() => {
    void refresh();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, startTimer);
  // Re-fetch when the global topbar range changes AND we are following it.
  watch([fromTime, toTime], () => {
    if (appliedFilter.value.rangeMs === 0) void refresh();
  });

  return {
    loading,
    timeseries,
    models,
    tokenDetails,
    annotationScores,
    cardinality,
    anomalies,
    totals,
    modelCount,
    topCostModel,
    draftFilter,
    updateFilter,
    applyFilters,
    resetFilters,
    refresh,
  };
}
