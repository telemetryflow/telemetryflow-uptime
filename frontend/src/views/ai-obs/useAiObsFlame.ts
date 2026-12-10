/**
 * useAiObsFlame — flame-page state for AI Observability.
 *
 * Selects an LLM trace, fetches its spans (/api/v2/ai-obs/traces/:id/spans),
 * maps them to the generic `Span` shape and builds the SAME parent-relative
 * flame levels the APM flamegraph consumes (aggregated by model::operation with
 * self-time), so it reuses TfoTraceFlamegraph verbatim.
 *
 * The aggregation logic lives in the shared, pure `aiObsTraceModel` module
 * (also used by the trace-detail page) so there is a single source of truth.
 */
import { computed, ref, watch } from "vue";
import { useAppStore } from "@/store";
import { useLogsStore } from "@/store/logs";
import { getTooltipSize, getTooltipColors } from "@/config/theme";
import { aiObsApi, llmSpanToSpan } from "@/api/ai-obs";
import type { Span } from "@/types";
import {
  sortSpans,
  modelsOf,
  traceWindow,
  makeSpanColor,
  buildFlameAggTree,
  buildFlameLevels,
} from "./aiObsTraceModel";

export function useAiObsFlame() {
  const appStore = useAppStore();

  const selectedTraceId = ref<string>("");
  const loading = ref(false);
  const spans = ref<Span[]>([]);

  // Related logs — logs correlated to the selected trace id (same trace id),
  // mirroring the APM Trace Detail "Related Logs" section. Reuses the shared
  // logs store (fetchByTraceId). Best-effort: never blocks the flame view.
  const logsStore = useLogsStore();
  const relatedLogs = computed(() => logsStore.logs);

  const tooltipSize = getTooltipSize("small");
  const tooltipColors = computed(() => getTooltipColors(appStore.isDarkMode));

  const sortedSpans = computed(() => sortSpans(spans.value));
  const traceDuration = computed(() => traceWindow(sortedSpans.value).duration);
  const models = computed(() => modelsOf(sortedSpans.value));

  // Distinct "services" (for the trace node-graph card badge). For an LLM
  // trace the node graph groups spans by serviceName (= model/provider/op), so
  // this is the count of distinct service nodes the graph will render.
  const serviceCount = computed(
    () => new Set(sortedSpans.value.map((s) => s.serviceName)).size,
  );

  const spanColor = computed(() => makeSpanColor(models.value));
  function getSpanColor(span: Span): string {
    return spanColor.value(span);
  }

  const flameGraphLevels = computed(() =>
    buildFlameLevels(buildFlameAggTree(sortedSpans.value)),
  );

  const selectedSpan = ref<Span | null>(null);
  function selectSpan(span: Span | null) {
    selectedSpan.value = span;
  }

  async function loadSpans(traceId: string) {
    if (!traceId) {
      spans.value = [];
      return;
    }
    loading.value = true;
    try {
      const [raw] = await Promise.all([
        aiObsApi.getSpans(traceId),
        // Best-effort: related logs must never fail/stall the flame load.
        logsStore.fetchByTraceId(traceId).catch(() => undefined),
      ]);
      spans.value = raw.map((s) => llmSpanToSpan(s, traceId));
    } finally {
      loading.value = false;
    }
  }

  function onSelectTrace(traceId: string) {
    selectedTraceId.value = traceId;
  }

  watch(selectedTraceId, (id) => void loadSpans(id));

  return {
    selectedTraceId,
    loading,
    spans,
    relatedLogs,
    sortedSpans,
    traceDuration,
    models,
    serviceCount,
    flameGraphLevels,
    getSpanColor,
    tooltipSize,
    tooltipColors,
    selectedSpan,
    selectSpan,
    onSelectTrace,
  };
}
