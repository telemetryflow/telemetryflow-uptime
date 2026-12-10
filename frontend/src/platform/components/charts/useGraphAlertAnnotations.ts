/**
 * useGraphAlertAnnotations — fetches alert instances scoped to a chart's graph
 * + the active time range, so the chart can overlay alert markers with the same
 * comprehensive metadata that ships to notification webhooks.
 *
 * Fetches lazily (only when `enabled` is true) and refetches whenever the time
 * range or graph id changes. Returns an empty list in mock mode or on error so
 * the chart simply renders without overlays.
 */
import { ref, watch, type Ref } from "vue";
import { storeToRefs } from "pinia";
import { useTimeRangeStore } from "@/platform/stores/time-range";
import { config } from "@/config";
import { alertingApi } from "@/api/alerting";
import type { Alert } from "@/types";

export interface UseGraphAlertAnnotationsOptions {
  /** When false (default), no fetch is performed until toggled on. */
  enabled: Ref<boolean>;
}

export function useGraphAlertAnnotations(
  graphId: Ref<string> | string,
  options: UseGraphAlertAnnotationsOptions,
) {
  const timeRangeStore = useTimeRangeStore();
  const { fromTime, toTime } = storeToRefs(timeRangeStore);

  const alerts = ref<Alert[]>([]);
  const loading = ref(false);

  const resolveGraphId = () =>
    typeof graphId === "string" ? graphId : graphId.value;

  async function fetchAnnotations() {
    const id = resolveGraphId();
    if (!id || !options.enabled.value || config.useMock) {
      alerts.value = [];
      return;
    }
    loading.value = true;
    try {
      alerts.value = await alertingApi.listInstancesForGraph(id, {
        from: fromTime.value.getTime(),
        to: toTime.value.getTime(),
      });
    } catch {
      alerts.value = [];
    } finally {
      loading.value = false;
    }
  }

  watch(
    [() => resolveGraphId(), options.enabled, fromTime, toTime],
    fetchAnnotations,
    { immediate: true },
  );

  return { alerts, loading, refresh: fetchAnnotations };
}
