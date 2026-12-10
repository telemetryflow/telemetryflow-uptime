/**
 * useTracesData — Composable owning ALL data logic for the Traces page.
 *
 * Responsibilities:
 *  - Stats fetching (tracesApi.getStats) and trend derivation
 *  - Stat panel cards via useStatPanelsFromRegistry
 *  - Chart data derivation (scatter + heatmap, with API + trace-derived fallback)
 *  - Auto-refresh timer (bound to appStore.refreshInterval)
 *  - Filter handlers (update / service change / find traces)
 *  - Time range sync (appStore.globalTimeRange)
 *
 * The composable does NOT own navigation — the orchestrator handles
 * trace-click routing. The Pinia tracesStore holds raw trace lists and
 * is accessed directly by the orchestrator for passthrough display props.
 */
import {
  ref,
  computed,
  watch,
  onMounted,
  onUnmounted,
  type ComputedRef,
  type Ref,
} from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import { useAppStore, useTracesStore } from "@/store";
import { tracesApi } from "@/api";
import type { TraceStatsResponse } from "@/api/traces";
import type { TraceFilterState } from "@/types";
import { formatBarChartCategories } from "@/utils/format";
import type { ChartSeries } from "@/utils/telemetry";
import { calculateTrend, buildTrendConfig } from "@/utils";
import {
  useStatPanelsFromRegistry,
  type StatPanelTrendInfo,
} from "@/composables/useStatPanelsFromRegistry";
import { config } from "@/config";
import { useTimeRangeStore } from "@/platform/stores/time-range";

export type HeatmapDataPoint = {
  x: number | string;
  y: number | string;
  value: number;
  xIndex?: number;
  yIndex?: number;
  isError?: boolean;
};

export interface HeatmapOverride {
  xCategories: string[];
  xTimestamps: number[];
  yCategories: string[];
  data: HeatmapDataPoint[];
  maxValue: number;
}

// Lookback time in ms
const lookbackMap: Record<string, number> = {
  "1h": 3600000,
  "2h": 7200000,
  "3h": 10800000,
  "6h": 21600000,
  "12h": 43200000,
  "24h": 86400000,
  "2d": 172800000,
  "7d": 604800000,
};

// Latency buckets for heatmap y-axis (no mock dependency)
const latencyBuckets = [
  "0", "5ms", "10ms", "25ms", "50ms", "100ms",
  "0.25s", "0.5s", "1s", "2.5s", "5s", "10s", ">10s", "errors",
];

export interface UseTracesDataReturn {
  // Stat panels
  mappedStatCards: ComputedRef<any[]>;
  traceStats: Ref<TraceStatsResponse>;

  // Charts
  scatterLegendSeries: ComputedRef<ChartSeries[]>;
  heatmapOverride: ComputedRef<HeatmapOverride>;
  heatmapLegendSeries: ComputedRef<ChartSeries[]>;

  // Filter handlers
  handleFilterUpdate: (state: TraceFilterState) => void;
  handleServiceChange: (service: string | null) => Promise<void>;
  handleFindTraces: () => Promise<void>;
}

export function useTracesData(): UseTracesDataReturn {
  const { t } = useI18n();
  const route = useRoute();
  const appStore = useAppStore();
  const tracesStore = useTracesStore();
  const timeRangeStore = useTimeRangeStore();

  // ─── Stat panels from registry (TRC20001–TRC20004) ──────────────────────────

  // Real aggregate stats from ClickHouse (via tracesApi.getStats)
  const traceStats = ref<TraceStatsResponse>({
    totalTraces: 0,
    errorCount: 0,
    avgDurationMs: 0,
    serviceCount: 0,
  });

  // Computed stats using real ClickHouse aggregates (not limited by fetchTraces limit)
  const tracesCount = computed(() => traceStats.value.totalTraces);
  const servicesCount = computed(
    () => traceStats.value.serviceCount || tracesStore.services.length,
  );
  const okCount = computed(
    () => traceStats.value.totalTraces - traceStats.value.errorCount,
  );
  const errorsCount = computed(() => traceStats.value.errorCount);

  // Calculate trends based on data counts (only for time-dependent stats)
  const tracesTrend = computed(() =>
    calculateTrend(tracesCount.value, undefined, 20),
  );
  const okTrend = computed(() => calculateTrend(okCount.value, undefined, 22));
  const errorsTrend = computed(() =>
    calculateTrend(errorsCount.value, undefined, 23),
  );
  // Note: Services count (TRC20002) is not time-dependent, so no trend

  /** Convert a raw calculateTrend number into the StatPanelTrendInfo shape */
  function toTrendInfo(raw: number): StatPanelTrendInfo {
    const cfg = buildTrendConfig(raw);
    return {
      trend: cfg.direction,
      trendValue: cfg.value,
      trendSuffix: cfg.suffix,
    };
  }

  // Stat panel cards driven by the stat-panel-registry
  const statCards = useStatPanelsFromRegistry(
    ["TRC20001", "TRC20002", "TRC20003", "TRC20004"],
    {
      TRC20001: tracesCount,
      TRC20002: servicesCount,
      TRC20003: okCount,
      TRC20004: errorsCount,
    },
    {
      TRC20001: computed(() => toTrendInfo(tracesTrend.value)),
      TRC20003: computed(() => toTrendInfo(okTrend.value)),
      TRC20004: computed(() => toTrendInfo(errorsTrend.value)),
    },
    { sizeOverride: "default" },
  );

  const mappedStatCards = computed(() =>
    statCards.value.map((c: any) => ({
      ...c,
      label: c.label ?? c.title,
      accent: c.accent ?? c.color,
      icon: (c.icon ?? "").replace(/^carbon:/, ""),
    })),
  );

  /** Build stats filter object from current trace filter state */
  function buildStatsFilters() {
    const f = tracesStore.filterState;
    const filters: {
      serviceName?: string;
      operationName?: string;
      minDuration?: number;
      maxDuration?: number;
    } = {};
    if (f.service) filters.serviceName = f.service;
    if (f.operation) filters.operationName = f.operation;
    if (f.minDuration != null) filters.minDuration = f.minDuration;
    if (f.maxDuration != null) filters.maxDuration = f.maxDuration;
    return Object.keys(filters).length > 0 ? filters : undefined;
  }

  // ─── Heatmap chart data (direct refs avoid multi-hop computed reactivity) ──
  const heatmapPoints = ref<HeatmapDataPoint[]>([]);
  const heatmapXCats = ref<string[]>([]);
  const heatmapXTimestamps = ref<number[]>([]);
  const heatmapMaxValue = ref(100);

  // Heatmap override for RegistryGraphPanel
  const heatmapOverride = computed<HeatmapOverride>(() => ({
    xCategories: heatmapXCats.value,
    xTimestamps: heatmapXTimestamps.value,
    yCategories: latencyBuckets,
    data: heatmapPoints.value,
    maxValue: heatmapMaxValue.value,
  }));

  // Legend series for Series Queries + color badges in Widget Properties
  const scatterLegendSeries = computed((): ChartSeries[] => [
    { name: t("telemetry.traces.legendSuccess"), data: [], color: "#22c55e" },
    { name: t("telemetry.traces.legendError"), data: [], color: "#ef4444" },
  ]);

  const heatmapLegendSeries = computed((): ChartSeries[] => [
    { name: t("telemetry.traces.legendLatency"), data: [], color: "#3b82f6" },
    { name: t("telemetry.traces.legendErrors"), data: [], color: "#ef4444" },
  ]);

  // ─── Data loading ────────────────────────────────────────────────────────────

  async function loadDiscoveryData(
    start: number,
    end: number,
    withStatsFilters = false,
  ) {
    const [statsResult] = await Promise.all([
      tracesApi
        .getStats(start, end, withStatsFilters ? buildStatsFilters() : undefined)
        .catch(() => null),
      tracesStore.fetchTraces({ start, end, limit: config.limitData }),
    ]);
    if (statsResult) {
      traceStats.value = statsResult;
    }
    tracesStore.deriveServicesWithCount();
    tracesStore.scatterData = [];
    tracesStore.heatmapData = [];
    heatmapPoints.value = [];
    heatmapXCats.value = [];
    heatmapXTimestamps.value = [];
    deriveChartsFromTraces();
    await loadHeatmapData(start, end);
  }

  /** Derive scatter data from fetched trace summaries. */
  function deriveChartsFromTraces() {
    const traces = tracesStore.filteredTraces;
    if (traces.length === 0) return;

    tracesStore.scatterData = traces.map((t) => ({
      traceId: t.traceId,
      timestamp: t.startTime,
      duration: t.duration,
      hasError: t.errorCount > 0,
      spanCount: t.spanCount,
      serviceName: t.rootService,
      operationName: t.rootOperation,
    }));
  }

  /** Parse a latency bucket label to milliseconds */
  function parseBucketToMs(bucket: string): number {
    if (bucket === "0") return 0;
    if (bucket.startsWith(">")) return parseBucketToMs(bucket.slice(1));
    if (bucket.endsWith("ms")) return parseFloat(bucket);
    if (bucket.endsWith("s")) return parseFloat(bucket) * 1000;
    return parseFloat(bucket) || 0;
  }

  /** Convert heatmap raw records to chart points and update refs. */
  function applyHeatmapData(
    data: {
      timestamp: number;
      latencyBucket: string;
      count: number;
      isError?: boolean;
    }[],
    start: number,
    end: number,
  ) {
    const timestamps = [...new Set(data.map((d) => d.timestamp))].sort(
      (a, b) => a - b,
    );
    const timestampToIndex = new Map(timestamps.map((t, i) => [t, i]));
    const bucketToIndex = new Map(latencyBuckets.map((b, i) => [b, i]));
    heatmapPoints.value = data.map((d) => ({
      x: timestampToIndex.get(d.timestamp) ?? 0,
      y: bucketToIndex.get(d.latencyBucket) ?? 0,
      value: d.count,
      isError: d.isError ?? false,
    }));
    heatmapXCats.value = formatBarChartCategories(timestamps, start, end, timeRangeStore.timezone);
    heatmapXTimestamps.value = timestamps;
    const nonErrorCounts = data.filter((d) => !d.isError).map((d) => d.count);
    heatmapMaxValue.value =
      nonErrorCounts.length > 0 ? Math.max(...nonErrorCounts, 100) : 100;
  }

  /** Derive heatmap from trace data (fallback when API endpoint unavailable).
   *  Uses scatterData (already confirmed populated) with filteredTraces as primary. */
  function deriveHeatmapFromTraces(start: number, end: number) {
    // Prefer filteredTraces; fall back to scatterData (scatter plot proves it has data)
    const rawTraces = tracesStore.filteredTraces;
    const entries: { timestamp: number; duration: number; hasError: boolean }[] =
      rawTraces.length > 0
        ? rawTraces.map((t) => ({
            timestamp: t.startTime,
            duration: t.duration,
            hasError: t.errorCount > 0,
          }))
        : tracesStore.scatterData.map((p) => ({
            timestamp: p.timestamp,
            duration: p.duration,
            hasError: p.hasError,
          }));

    if (entries.length === 0) return;

    const TIME_SLOTS = 20;
    const validTs = entries.map((e) => e.timestamp).filter((t) => t > 0);
    const tsStart = validTs.length > 0 ? Math.min(...validTs) : start;
    const tsEnd = validTs.length > 0 ? Math.max(...validTs) : end;
    const rangeSpan = tsEnd > tsStart ? tsEnd - tsStart : end - start;
    const slotSize = (rangeSpan || 60_000) / TIME_SLOTS;

    // Replace timestamp=0 entries by distributing evenly
    const slottable = entries.map((e, i) => ({
      ...e,
      timestamp:
        e.timestamp > 0 ? e.timestamp : tsStart + (i / entries.length) * rangeSpan,
    }));

    const bucketBounds = latencyBuckets
      .filter((b) => b !== "errors")
      .map((label, i, arr) => ({
        label,
        min: parseBucketToMs(label),
        max: i + 1 < arr.length ? parseBucketToMs(arr[i + 1]) : Infinity,
      }));

    const heatmap: {
      timestamp: number;
      latencyBucket: string;
      count: number;
      isError: boolean;
    }[] = [];
    for (let i = 0; i < TIME_SLOTS; i++) {
      const slotStart = tsStart + i * slotSize;
      const slot = slottable.filter(
        (e) => e.timestamp >= slotStart && e.timestamp < slotStart + slotSize,
      );
      for (const { label, min, max } of bucketBounds) {
        const ok = slot.filter(
          (e) => !e.hasError && e.duration >= min && e.duration < max,
        ).length;
        const err = slot.filter(
          (e) => e.hasError && e.duration >= min && e.duration < max,
        ).length;
        if (ok > 0)
          heatmap.push({ timestamp: slotStart, latencyBucket: label, count: ok, isError: false });
        if (err > 0)
          heatmap.push({ timestamp: slotStart, latencyBucket: label, count: err, isError: true });
      }
    }

    if (heatmap.length > 0) {
      tracesStore.heatmapData = heatmap;
      applyHeatmapData(heatmap, start, end);
    }
  }

  /** Load heatmap from dedicated API, fall back to trace-derived data (no mock). */
  async function loadHeatmapData(start: number, end: number) {
    try {
      const data = await tracesApi.getHeatmap(start, end);
      if (data.length > 0) {
        tracesStore.heatmapData = data;
        applyHeatmapData(data, start, end);
        return;
      }
    } catch {
      // endpoint not implemented — fall through to trace derivation
    }
    // Derive from real trace summaries already in store
    deriveHeatmapFromTraces(start, end);
  }

  // ── Auto-refresh timer (bound to appStore.refreshInterval) ──
  let refreshTimer: ReturnType<typeof setInterval> | null = null;

  function refreshDiscovery() {
    const { start, end } = appStore.globalTimeRange;
    return loadDiscoveryData(start, end, true);
  }

  function startTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(refreshDiscovery, appStore.refreshInterval);
    }
  }

  onMounted(async () => {
    const { start, end } = appStore.globalTimeRange;
    await Promise.all([
      loadDiscoveryData(start, end),
      tracesStore.fetchServices(),
    ]);

    // Check for service query parameter from URL
    const serviceFromUrl = route.query.service as string | undefined;
    if (serviceFromUrl) {
      tracesStore.updateFilter({
        ...tracesStore.filterState,
        service: serviceFromUrl,
      });
      await tracesStore.fetchOperations(serviceFromUrl);
      // Auto-trigger search with the service filter
      await handleFindTraces();
    } else {
      // Auto-select the first (most active) service as default filter
      const firstService = tracesStore.servicesWithCount[0]?.name;
      if (firstService) {
        tracesStore.updateFilter({ service: firstService });
        await tracesStore.fetchOperations(firstService);
      }
    }
    startTimer();
  });

  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });

  watch(
    () => appStore.globalTimeRange,
    async ({ start, end }) => {
      await loadDiscoveryData(start, end, true);
    },
  );

  watch(() => appStore.refreshInterval, () => startTimer());

  // ─── Filter handlers ─────────────────────────────────────────────────────────

  // Handle filter state updates
  function handleFilterUpdate(state: TraceFilterState) {
    tracesStore.updateFilter(state);
  }

  // Handle service change in filter sidebar
  async function handleServiceChange(service: string | null) {
    if (service) {
      await tracesStore.fetchOperations(service);
    }
  }

  // Handle Find Traces button
  async function handleFindTraces() {
    const { filterState } = tracesStore;
    const now = Date.now();
    const lookbackMs = lookbackMap[filterState.lookback] || lookbackMap["1h"];
    const start = now - lookbackMs;
    const end = now;

    // Re-fetch stats with current filters so stat panels stay in sync
    const [statsResult] = await Promise.all([
      tracesApi.getStats(start, end, buildStatsFilters()).catch(() => null),
      tracesStore.searchTraces(
        filterState.service || undefined,
        filterState.operation || undefined,
        start,
        end,
        filterState.limit,
      ),
    ]);
    if (statsResult) {
      traceStats.value = statsResult;
    }
    tracesStore.scatterData = [];
    tracesStore.heatmapData = [];
    heatmapPoints.value = [];
    heatmapXCats.value = [];
    heatmapXTimestamps.value = [];
    deriveChartsFromTraces();
    await loadHeatmapData(start, end);
  }

  return {
    mappedStatCards,
    traceStats,
    scatterLegendSeries,
    heatmapOverride,
    heatmapLegendSeries,
    handleFilterUpdate,
    handleServiceChange,
    handleFindTraces,
  };
}
