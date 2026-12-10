/**
 * useAiObsTimeRange — the time window for AI-Obs trace surfaces (list / flame /
 * detail), sourced from the shared global time-range store.
 *
 * AI-Obs traces are sporadic (a handful of Playground / chat runs), so the
 * platform-wide default of "Last 15 minutes" is too narrow — a run older than
 * 15 min drops out of the Traces list even though it still opens fine from its
 * deep link (the detail falls back to the backend's 24h default). To fix that
 * WITHOUT changing the global default for every other signal, the first time an
 * AI-Obs trace surface mounts in a session we WIDEN a too-narrow *relative*
 * window to 24h. This is visible in the topbar picker and fully overridable:
 *   - a deliberately wider range (>= 24h, 7d, …) or an absolute window is left
 *     untouched (we only ever widen, never shrink),
 *   - any later user change wins (seeded once per session; revisits don't clobber).
 *
 * Both useAiObsData (list + flame) and useAiObsTraceDetail consume this so the
 * list, stats, and the trace detail all query the SAME window.
 */
import { onMounted } from "vue";
import { storeToRefs } from "pinia";
import { useTimeRangeStore } from "@/platform/stores/time-range";

const DAY_MS = 24 * 60 * 60 * 1000;

// One-shot per SPA session (resets on a full page reload, which restores the
// persisted range anyway). Module-level so navigating between AI-Obs pages does
// not re-seed and override a choice the user made since.
let seeded = false;

export function useAiObsTimeRange() {
  const store = useTimeRangeStore();
  const { fromTime, toTime } = storeToRefs(store);

  onMounted(() => {
    if (seeded) return;
    seeded = true;
    if (store.mode === "relative" && store.rangeMs < DAY_MS) {
      store.setRange("24h");
    }
  });

  return { fromTime, toTime };
}
