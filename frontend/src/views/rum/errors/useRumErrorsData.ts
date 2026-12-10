/**
 * useRumErrorsData — owns ALL state for the RUM Errors page.
 *
 *  - Fetches /api/v2/rum/timeseries (errors-over-time) + /api/v2/rum/overview
 *    (error rate) + /api/v2/rum/errors (JS error groups) in parallel
 *  - Reuses the shared RumFilterState + Apply/Refresh
 *  - Global auto-refresh wired to useAppStore().refreshInterval
 *
 * Every value comes from REAL responses (or the api-client mock) — no fabrication.
 */
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useAppStore } from "@/store";
import { useTimeRangeStore } from "@/platform/stores/time-range";
import { storeToRefs } from "pinia";
import {
  rumApi,
  type RumOverview,
  type RumTimeseriesBucket,
  type RumErrorGroupRow,
} from "@/api/rum";
import { DEFAULT_FILTER, type RumFilterState } from "../useRumData";

const DEFAULT_PAGE_SIZE = 20;

const EMPTY_OVERVIEW: RumOverview = {
  activeUsers: 0,
  sessions: 0,
  viewsPerSession: 0,
  errorRate: 0,
  apdex: 0,
  p75LcpMs: 0,
  p75InpMs: 0,
  p75Cls: 0,
};

/** Top error types by aggregated occurrence count (from the loaded groups). */
export interface RumErrorTypeSlice {
  type: string;
  count: number;
}

export function useRumErrorsData() {
  const appStore = useAppStore();
  const timeRangeStore = useTimeRangeStore();
  const { fromTime, toTime } = storeToRefs(timeRangeStore);

  const loading = ref(false);
  const overview = ref<RumOverview>({ ...EMPTY_OVERVIEW });
  const timeseries = ref<RumTimeseriesBucket[]>([]);
  const groups = ref<RumErrorGroupRow[]>([]);
  const total = ref(0);
  const page = ref(1);
  const pageSize = ref(DEFAULT_PAGE_SIZE);

  const appliedFilter = ref<RumFilterState>({ ...DEFAULT_FILTER });
  const draftFilter = ref<RumFilterState>({ ...DEFAULT_FILTER });

  const totalErrors = computed(() =>
    timeseries.value.reduce((sum, b) => sum + b.errorCount, 0),
  );
  const peakPerInterval = computed(() =>
    timeseries.value.reduce((max, b) => Math.max(max, b.errorCount), 0),
  );
  const avgPerInterval = computed(() => {
    const nz = timeseries.value.filter((b) => b.errorCount > 0);
    return nz.length ? Math.round(totalErrors.value / nz.length) : 0;
  });
  const distinctTypes = computed(
    () => new Set(groups.value.map((g) => g.type)).size,
  );
  const affectedSessions = computed(() =>
    groups.value.reduce((sum, g) => sum + g.affectedSessions, 0),
  );
  const topGroupCount = computed(() =>
    groups.value.reduce((max, g) => Math.max(max, g.count), 0),
  );

  const topTypes = computed<RumErrorTypeSlice[]>(() => {
    const byType = new Map<string, number>();
    for (const g of groups.value) {
      byType.set(g.type, (byType.get(g.type) ?? 0) + g.count);
    }
    return Array.from(byType.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  });

  function resolveWindow(): { from: number; to: number } {
    const { rangeMs } = appliedFilter.value;
    if (rangeMs > 0) {
      const to = Date.now();
      return { from: to - rangeMs, to };
    }
    return { from: fromTime.value.getTime(), to: toTime.value.getTime() };
  }

  async function refresh() {
    loading.value = true;
    try {
      const w = resolveWindow();
      const [ov, ts, errs] = await Promise.all([
        rumApi.getOverview(w),
        rumApi.getTimeseries(w),
        rumApi.getErrors({ ...w, page: page.value, pageSize: pageSize.value }),
      ]);
      overview.value = ov;
      timeseries.value = ts;
      groups.value = errs.items;
      total.value = errs.total;
      page.value = errs.page;
      pageSize.value = errs.pageSize;
    } finally {
      loading.value = false;
    }
  }

  function updateFilter(next: Partial<RumFilterState>) {
    draftFilter.value = { ...draftFilter.value, ...next };
  }
  function applyFilters() {
    appliedFilter.value = { ...draftFilter.value };
    page.value = 1;
    void refresh();
  }
  function resetFilters() {
    draftFilter.value = { ...DEFAULT_FILTER };
    appliedFilter.value = { ...DEFAULT_FILTER };
    page.value = 1;
    void refresh();
  }
  function changePage(next: number) {
    page.value = next;
    void refresh();
  }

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
  watch([fromTime, toTime], () => {
    if (appliedFilter.value.rangeMs === 0) void refresh();
  });

  return {
    loading,
    overview,
    timeseries,
    groups,
    topTypes,
    totalErrors,
    peakPerInterval,
    avgPerInterval,
    distinctTypes,
    affectedSessions,
    topGroupCount,
    total,
    page,
    pageSize,
    draftFilter,
    updateFilter,
    applyFilters,
    resetFilters,
    changePage,
    refresh,
  };
}
