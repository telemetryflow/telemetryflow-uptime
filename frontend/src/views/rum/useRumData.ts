/**
 * useRumData — owns ALL state/data logic for the RUM Overview + Sessions pages.
 *
 *  - Fetches /api/v2/rum/overview + /api/v2/rum/sessions (+ derived timeseries)
 *    in parallel
 *  - Time window from a local range filter (defaults to the global topbar range)
 *    with the standard Apply/Refresh
 *  - Global auto-refresh wired to useAppStore().refreshInterval
 *
 * Everything here comes from REAL responses (or the api-client mock in mock
 * mode) — no fabrication in the view layer.
 */
import { ref, onMounted, onUnmounted, watch } from "vue";
import { useAppStore } from "@/store";
import { useTimeRangeStore } from "@/platform/stores/time-range";
import { storeToRefs } from "pinia";
import {
  rumApi,
  type RumOverview,
  type RumSessionRow,
  type RumTimeseriesBucket,
} from "@/api/rum";

/** Selectable time-range spans (ms). 0 = follow the global topbar range. */
export const RANGE_OPTIONS = [
  { labelKey: "rum.filter.rangeGlobal", value: 0 },
  { labelKey: "rum.filter.range1h", value: 3_600_000 },
  { labelKey: "rum.filter.range6h", value: 21_600_000 },
  { labelKey: "rum.filter.range24h", value: 86_400_000 },
  { labelKey: "rum.filter.range7d", value: 604_800_000 },
] as const;

/** Device-type filter options. "" = all. */
export const DEVICE_OPTIONS = [
  { labelKey: "rum.filter.allDevices", value: "" },
  { labelKey: "rum.filter.deviceDesktop", value: "desktop" },
  { labelKey: "rum.filter.deviceMobile", value: "mobile" },
  { labelKey: "rum.filter.deviceTablet", value: "tablet" },
] as const;

export interface RumFilterState {
  /** Range span in ms; 0 = follow global topbar range. */
  rangeMs: number;
  /** Device type filter ("" = all). */
  deviceType: string;
  /** Only sessions that had at least one error. */
  errorsOnly: boolean;
}

export const DEFAULT_FILTER: RumFilterState = { rangeMs: 0, deviceType: "", errorsOnly: false };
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

export function useRumData() {
  const appStore = useAppStore();
  const timeRangeStore = useTimeRangeStore();
  const { fromTime, toTime } = storeToRefs(timeRangeStore);

  const loading = ref(false);
  const overview = ref<RumOverview>({ ...EMPTY_OVERVIEW });
  const timeseries = ref<RumTimeseriesBucket[]>([]);
  const sessions = ref<RumSessionRow[]>([]);
  const total = ref(0);
  const page = ref(1);
  const pageSize = ref(DEFAULT_PAGE_SIZE);

  const appliedFilter = ref<RumFilterState>({ ...DEFAULT_FILTER });
  const draftFilter = ref<RumFilterState>({ ...DEFAULT_FILTER });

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
      const { deviceType, errorsOnly } = appliedFilter.value;
      const [ov, ts, sess] = await Promise.all([
        rumApi.getOverview(w),
        rumApi.getTimeseries(w),
        rumApi.getSessions({
          ...w,
          page: page.value,
          pageSize: pageSize.value,
          deviceType: deviceType || undefined,
          hasError: errorsOnly ? true : undefined,
        }),
      ]);
      overview.value = ov;
      timeseries.value = ts;
      sessions.value = sess.items;
      total.value = sess.total;
      page.value = sess.page;
      pageSize.value = sess.pageSize;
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
  watch([fromTime, toTime], () => {
    if (appliedFilter.value.rangeMs === 0) void refresh();
  });

  return {
    loading,
    overview,
    timeseries,
    sessions,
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
