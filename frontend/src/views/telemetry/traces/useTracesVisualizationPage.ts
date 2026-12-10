/**
 * useTracesVisualizationPage — composable for the Waterfall and Flame pages.
 *
 * Combines:
 *  - useTracesData  → stat panels + filter handlers (traces list state
 *                     lives in tracesStore and is read there directly)
 *  - useTraceDetail → waterfall tree, flame levels, related logs (loaded
 *                     on demand when user selects a trace row)
 *
 * The composable owns:
 *  - selectedTraceId: the currently visualized trace
 *  - showLogsPanel: right-side related-logs drawer visibility
 *  - onSelectTrace / onViewLogs: event handlers for the datatable actions
 */
import { ref, computed } from "vue";
import { useTracesData } from "./useTracesData";
import { useTraceDetail } from "./useTraceDetail";
import type { TraceDetailTab } from "./useTraceDetail";

export function useTracesVisualizationPage(defaultTab: TraceDetailTab = "waterfall") {
  // ── selected trace ─────────────────────────────────────────────────────────
  const selectedTraceId = ref<string>("");
  const showLogsPanel = ref(false);

  // useTraceDetail watches this ref; empty string → composable idles.
  const traceIdRef = computed(() => selectedTraceId.value);

  // ── stat panels + filter handlers ──────────────────────────────────────────
  // (traces list / loading / filter-state come from tracesStore in the view)
  const { mappedStatCards, handleFilterUpdate, handleServiceChange, handleFindTraces } =
    useTracesData();

  // ── trace detail (visualization) ────────────────────────────────────────────
  const traceDetail = useTraceDetail({ traceId: traceIdRef, initialTab: defaultTab });

  // ── event handlers ──────────────────────────────────────────────────────────
  function onSelectTrace(traceId: string) {
    selectedTraceId.value = traceId;
    showLogsPanel.value = false;
  }

  function onViewLogs(traceId: string) {
    selectedTraceId.value = traceId;
    showLogsPanel.value = true;
  }

  function closeLogsPanel() {
    showLogsPanel.value = false;
  }

  return {
    // stat panels
    mappedStatCards,
    // filter handlers
    handleFilterUpdate,
    handleServiceChange,
    handleFindTraces,
    // trace detail (all fields from useTraceDetail)
    ...traceDetail,
    // selection state
    selectedTraceId,
    showLogsPanel,
    // handlers
    onSelectTrace,
    onViewLogs,
    closeLogsPanel,
  };
}
