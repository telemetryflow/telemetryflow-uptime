/**
 * useRumPerformanceData — owns ALL state for the RUM Performance page.
 *
 *  - Fetches /api/v2/rum/timeseries (percentile Web Vitals trends) +
 *    /api/v2/rum/overview (Apdex) + /api/v2/rum/views (by-page table) in parallel
 *  - Reuses the shared RumFilterState (range / device / errors-only) + Apply/Refresh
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
  type RumViewRow,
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

/** Averaged percentile roll-ups over the fetched buckets (for the stat row). */
export interface RumPerfSummary {
  p75LcpMs: number;
  p95LcpMs: number;
  p75InpMs: number;
  p95InpMs: number;
  p75Cls: number;
  p75FcpMs: number;
  p75TtfbMs: number;
  apdex: number;
}

function avg(values: number[]): number {
  const nz = values.filter((v) => v > 0);
  if (nz.length === 0) return 0;
  return nz.reduce((a, b) => a + b, 0) / nz.length;
}

export function useRumPerformanceData() {
  const appStore = useAppStore();
  const timeRangeStore = useTimeRangeStore();
  const { fromTime, toTime } = storeToRefs(timeRangeStore);

  const loading = ref(false);
  const overview = ref<RumOverview>({ ...EMPTY_OVERVIEW });
  const timeseries = ref<RumTimeseriesBucket[]>([]);
  const pages = ref<RumViewRow[]>([]);
  const total = ref(0);
  const page = ref(1);
  const pageSize = ref(DEFAULT_PAGE_SIZE);

  const appliedFilter = ref<RumFilterState>({ ...DEFAULT_FILTER });
  const draftFilter = ref<RumFilterState>({ ...DEFAULT_FILTER });

  const summary = computed<RumPerfSummary>(() => {
    const b = timeseries.value;
    return {
      p75LcpMs: Math.round(avg(b.map((x) => x.p75LcpMs))),
      p95LcpMs: Math.round(avg(b.map((x) => x.p95LcpMs))),
      p75InpMs: Math.round(avg(b.map((x) => x.p75InpMs))),
      p95InpMs: Math.round(avg(b.map((x) => x.p95InpMs))),
      p75Cls: Number(avg(b.map((x) => x.p75Cls)).toFixed(3)),
      p75FcpMs: Math.round(avg(b.map((x) => x.p75FcpMs))),
      p75TtfbMs: Math.round(avg(b.map((x) => x.p75TtfbMs))),
      apdex: overview.value.apdex,
    };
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
      const [ov, ts, views] = await Promise.all([
        rumApi.getOverview(w),
        rumApi.getTimeseries(w),
        rumApi.getViews({ ...w, page: page.value, pageSize: pageSize.value }),
      ]);
      overview.value = ov;
      timeseries.value = ts;
      pages.value = views.items;
      total.value = views.total;
      page.value = views.page;
      pageSize.value = views.pageSize;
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
    summary,
    pages,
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
