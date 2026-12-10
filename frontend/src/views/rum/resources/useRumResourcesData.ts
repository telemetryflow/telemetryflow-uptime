/**
 * useRumResourcesData — owns ALL state for the RUM Resources page.
 *
 *  - Fetches /api/v2/rum/resources (resource timing rows) and derives the
 *    slowest resources + a by-host breakdown + the stat row from the real rows
 *  - Reuses the shared RumFilterState + Apply/Refresh
 *  - Global auto-refresh wired to useAppStore().refreshInterval
 *
 * Every value comes from REAL responses (or the api-client mock) — no fabrication.
 */
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useAppStore } from "@/store";
import { useTimeRangeStore } from "@/platform/stores/time-range";
import { storeToRefs } from "pinia";
import { rumApi, type RumResourceRow } from "@/api/rum";
import { DEFAULT_FILTER, type RumFilterState } from "../useRumData";

const DEFAULT_PAGE_SIZE = 20;
const HTTP_ERROR_THRESHOLD = 400;

/** Slowest resource for the ranking chart. */
export interface RumResourceSlice {
  label: string;
  durationMs: number;
}

/** Per-host aggregate for the breakdown chart. */
export interface RumHostSlice {
  host: string;
  count: number;
  avgDurationMs: number;
}

function pctl(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

export function useRumResourcesData() {
  const appStore = useAppStore();
  const timeRangeStore = useTimeRangeStore();
  const { fromTime, toTime } = storeToRefs(timeRangeStore);

  const loading = ref(false);
  const resources = ref<RumResourceRow[]>([]);
  const total = ref(0);
  const page = ref(1);
  const pageSize = ref(DEFAULT_PAGE_SIZE);

  const appliedFilter = ref<RumFilterState>({ ...DEFAULT_FILTER });
  const draftFilter = ref<RumFilterState>({ ...DEFAULT_FILTER });

  const avgDuration = computed(() => {
    const r = resources.value;
    return r.length ? Math.round(r.reduce((s, x) => s + x.durationMs, 0) / r.length) : 0;
  });
  const p95Duration = computed(() =>
    pctl(
      resources.value.map((x) => x.durationMs).sort((a, b) => a - b),
      95,
    ),
  );
  const slowestDuration = computed(() =>
    resources.value.reduce((max, x) => Math.max(max, x.durationMs), 0),
  );
  const errorResponses = computed(
    () => resources.value.filter((x) => x.statusCode >= HTTP_ERROR_THRESHOLD).length,
  );
  const distinctHosts = computed(() => new Set(resources.value.map((x) => x.urlHost)).size);
  const getCount = computed(() => resources.value.filter((x) => x.method === "GET").length);
  const postCount = computed(() => resources.value.filter((x) => x.method !== "GET").length);

  const slowest = computed<RumResourceSlice[]>(() =>
    [...resources.value]
      .sort((a, b) => b.durationMs - a.durationMs)
      .slice(0, 8)
      .map((x) => ({ label: `${x.method} ${x.urlPath}`, durationMs: x.durationMs })),
  );

  const byHost = computed<RumHostSlice[]>(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const x of resources.value) {
      const cur = map.get(x.urlHost) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += x.durationMs;
      map.set(x.urlHost, cur);
    }
    return Array.from(map.entries())
      .map(([host, v]) => ({
        host,
        count: v.count,
        avgDurationMs: v.count ? Math.round(v.total / v.count) : 0,
      }))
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
      const res = await rumApi.getResources({
        ...w,
        page: page.value,
        pageSize: pageSize.value,
      });
      resources.value = res.items;
      total.value = res.total;
      page.value = res.page;
      pageSize.value = res.pageSize;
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
    resources,
    slowest,
    byHost,
    avgDuration,
    p95Duration,
    slowestDuration,
    errorResponses,
    distinctHosts,
    getCount,
    postCount,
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
