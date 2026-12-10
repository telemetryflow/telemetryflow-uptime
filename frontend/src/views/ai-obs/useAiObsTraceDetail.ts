/**
 * useAiObsTraceDetail — state for the AI-Obs trace detail page.
 *
 * Fetches one LLM trace (/traces/:id) + its spans (/traces/:id/spans), then
 * exposes everything the detail page needs: a stat row, the APM-grade Waterfall
 * (TfoTraceWaterfall) and Flame graph (TfoTraceFlamegraph), and a per-model
 * comparison table (one row per span — a Playground trace's sibling model spans
 * read as a side-by-side comparison of latency / tokens / cost / status).
 *
 * All span→viz transforms live in the shared pure `aiObsTraceModel` module
 * (same source of truth as the flame page). Data refresh honors the global
 * auto-refresh interval.
 */
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useAppStore } from "@/store";
import { useAiObsTimeRange } from "./useAiObsTimeRange";
import { useLogsStore } from "@/store/logs";
import { getTooltipSize, getTooltipColors } from "@/config/theme";
import { aiObsApi, llmSpanToSpan } from "@/api/ai-obs";
import type { LlmSpan, LlmTrace } from "@/api/ai-obs";
import type { Span, AggWaterfallNode } from "@/types";
import {
  sortSpans,
  modelsOf,
  traceWindow,
  makeSpanColor,
  buildFlameAggTree,
  buildFlameLevels,
  buildWaterfallTree,
  flattenWaterfall,
  allWaterfallNodeIds,
  makeAggPosition,
} from "./aiObsTraceModel";

/** One comparison-table row — a single span's model/cost/token evidence. */
export interface ModelComparisonRow {
  spanId: string;
  model: string;
  provider: string;
  operation: string;
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  cost: number;
  status: string;
  timestamp: string | number;
}

export interface AiObsTraceStats {
  totalLatencyMs: number;
  modelCount: number;
  spanCount: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  totalCost: number;
  errorCount: number;
  status: "ok" | "error";
}

/**
 * @param options.windowless  When true, fetch the trace/spans WITHOUT the global
 *   time-range window (from/to omitted) so the backend falls back to its own
 *   live now-based 24h default. Required for a FRESH trace (e.g. the Playground
 *   completion popup): the global picker's `toTime` is snapshotted at page load,
 *   so a completion run minutes later has span timestamps AFTER `toTime` and
 *   would be filtered out ("no spans in the selected time range"). The
 *   deep-linked detail page keeps the picker window (windowless = false) so an
 *   OLD trace still resolves against the chosen range.
 */
export function useAiObsTraceDetail(
  traceId: () => string,
  options: { windowless?: boolean } = {},
) {
  const appStore = useAppStore();
  // Same window as the Traces list (widens the 15m global default to 24h on first
  // entry) so a trace opened from its deep link resolves consistently with the list.
  const { fromTime, toTime } = useAiObsTimeRange();

  const loading = ref(false);
  const error = ref<string | null>(null);
  const trace = ref<LlmTrace | null>(null);
  const rawSpans = ref<LlmSpan[]>([]);

  // Related logs — logs correlated to this trace id (e.g. the Playground run log
  // under service `ai-obs.playground`). Reuses the shared logs store.
  const logsStore = useLogsStore();
  const relatedLogs = computed(() => logsStore.logs);

  const tooltipSize = getTooltipSize("small");
  const tooltipColors = computed(() => getTooltipColors(appStore.isDarkMode));
  const isDarkMode = computed(() => appStore.isDarkMode);

  const spans = computed<Span[]>(() =>
    rawSpans.value.map((s) => llmSpanToSpan(s, traceId())),
  );
  const sortedSpans = computed(() => sortSpans(spans.value));
  const window = computed(() => traceWindow(sortedSpans.value));
  const traceStart = computed(() => window.value.start);
  const traceDuration = computed(() => window.value.duration);
  const models = computed(() => modelsOf(sortedSpans.value));

  const spanColorFn = computed(() => makeSpanColor(models.value));
  function getSpanColor(span: Span): string {
    return spanColorFn.value(span);
  }

  // ── Flame ──────────────────────────────────────────────────────────────
  const flameGraphLevels = computed(() =>
    buildFlameLevels(buildFlameAggTree(sortedSpans.value)),
  );

  // ── Waterfall (expand/collapse) ──────────────────────────────────────────
  const waterfallTree = computed(() => buildWaterfallTree(sortedSpans.value));
  const expandedAggNodes = ref<Set<string>>(new Set());
  const flatNodes = computed(() =>
    flattenWaterfall(waterfallTree.value, expandedAggNodes.value),
  );
  const aggPosition = computed(() => makeAggPosition(traceStart.value, traceDuration.value));

  function toggleAggNode(nodeId: string) {
    const next = new Set(expandedAggNodes.value);
    if (next.has(nodeId)) next.delete(nodeId);
    else next.add(nodeId);
    expandedAggNodes.value = next;
  }
  function expandAllAgg() {
    expandedAggNodes.value = allWaterfallNodeIds(waterfallTree.value);
  }
  function collapseAllAgg() {
    expandedAggNodes.value = new Set();
  }

  // Auto-expand the first two levels when the tree (re)loads.
  watch(waterfallTree, (tree) => {
    if (tree.length && expandedAggNodes.value.size === 0) {
      const ids = new Set<string>();
      function collect(nodes: AggWaterfallNode[]) {
        for (const n of nodes) {
          if (n.depth <= 1) ids.add(n.id);
          collect(n.children);
        }
      }
      collect(tree);
      expandedAggNodes.value = ids;
    }
  });

  // ── Stats (prefer trace payload; fall back to span-derived) ──────────────
  const stats = computed<AiObsTraceStats>(() => {
    const ss = sortedSpans.value;
    const prompt = rawSpans.value.reduce((a, s) => a + (Number(s.prompt_tokens) || 0), 0);
    const completion = rawSpans.value.reduce(
      (a, s) => a + (Number(s.completion_tokens) || 0),
      0,
    );
    const totalTokens =
      trace.value?.totalTokens ??
      rawSpans.value.reduce((a, s) => a + (Number(s.total_tokens) || 0), 0);
    const totalCost =
      trace.value?.totalCost ??
      Number(rawSpans.value.reduce((a, s) => a + (Number(s.cost_estimate) || 0), 0).toFixed(6));
    const errorCount =
      trace.value?.errorCount ?? ss.filter((s) => s.status.code === "error").length;
    return {
      totalLatencyMs: trace.value?.durationMs ?? window.value.duration,
      modelCount: trace.value?.models?.length ?? models.value.length,
      spanCount: trace.value?.spanCount ?? ss.length,
      promptTokens: prompt,
      completionTokens: completion,
      totalTokens,
      totalCost,
      errorCount,
      status: errorCount > 0 ? "error" : "ok",
    };
  });

  // ── Model comparison rows (one per span) ─────────────────────────────────
  const comparisonRows = computed<ModelComparisonRow[]>(() =>
    [...rawSpans.value]
      .map((s) => ({
        spanId: s.span_id,
        model: s.model_id || s.provider_type || s.name || "llm",
        provider: s.provider_type || "—",
        operation: s.name || "span",
        latencyMs: Number(s.latency_ms) || 0,
        promptTokens: Number(s.prompt_tokens) || 0,
        completionTokens: Number(s.completion_tokens) || 0,
        totalTokens: Number(s.total_tokens) || 0,
        cost: Number(s.cost_estimate) || 0,
        status: (s.status_code || "unset").toLowerCase(),
        timestamp: s.timestamp,
      }))
      .sort((a, b) => b.latencyMs - a.latencyMs),
  );

  // ── Span drawer selection ────────────────────────────────────────────────
  const selectedSpanId = ref<string | null>(null);
  const selectedRawSpan = computed<LlmSpan | null>(
    () => rawSpans.value.find((s) => s.span_id === selectedSpanId.value) ?? null,
  );
  function selectSpanById(spanId: string | null) {
    selectedSpanId.value = spanId;
  }
  function selectSpan(span: Span | null) {
    selectedSpanId.value = span?.spanId ?? null;
  }

  // ── Load + refresh ───────────────────────────────────────────────────────
  async function load() {
    const id = traceId();
    if (!id) {
      trace.value = null;
      rawSpans.value = [];
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      // Fresh-trace surfaces (popup) fetch windowless so the just-created spans
      // (timestamp ≥ the snapshotted picker `toTime`) are never filtered out.
      const window = options.windowless
        ? undefined
        : { from: fromTime.value.getTime(), to: toTime.value.getTime() };
      const [t, sp] = await Promise.all([
        aiObsApi.getTrace(id, window),
        aiObsApi.getSpans(id, window),
        // Best-effort: related logs must never fail/stall the trace detail load.
        logsStore.fetchByTraceId(id).catch(() => undefined),
      ]);
      trace.value = t;
      rawSpans.value = sp;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to load trace";
      trace.value = null;
      rawSpans.value = [];
    } finally {
      loading.value = false;
    }
  }

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void load(), appStore.refreshInterval);
    }
  }
  onMounted(() => {
    void load();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, startTimer);
  watch(traceId, () => {
    expandedAggNodes.value = new Set();
    selectedSpanId.value = null;
    void load();
  });
  // Refetch when the shared time window changes (picker), same as the list.
  watch([fromTime, toTime], () => void load());

  return {
    loading,
    error,
    trace,
    spans,
    sortedSpans,
    relatedLogs,
    models,
    traceDuration,
    stats,
    // flame
    flameGraphLevels,
    getSpanColor,
    tooltipSize,
    tooltipColors,
    isDarkMode,
    // waterfall
    flatNodes,
    aggPosition,
    toggleAggNode,
    expandAllAgg,
    collapseAllAgg,
    // comparison + drawer
    comparisonRows,
    selectedSpanId,
    selectedRawSpan,
    selectSpanById,
    selectSpan,
    reload: load,
  };
}
