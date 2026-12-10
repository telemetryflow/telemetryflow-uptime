/**
 * useAiObsMonitorsData — owns ALL state/data logic for the AI Monitors page
 * (findings derived from the per-model cost/latency anomaly signal).
 *
 *  - Fetches /api/v2/ai-obs/monitors/findings for the selected window
 *  - Time window from a local range filter (defaults to the global topbar range)
 *  - Client-side severity filter (all / critical / warning / info)
 *  - Global auto-refresh wired to useAppStore().refreshInterval
 *
 * Everything derived here comes from REAL responses (or the api-client mock in
 * mock mode) — no fabrication in the view layer.
 */
import { computed, ref, onMounted, onUnmounted, watch } from "vue";
import { useAppStore } from "@/store";
import { useTimeRangeStore } from "@/platform/stores/time-range";
import { storeToRefs } from "pinia";
import {
  aiObsMonitorsApi,
  type AiObsFinding,
  type AiObsFindingCounts,
  type FindingSeverity,
} from "@/api/ai-obs-monitors";

/** Selectable time-range spans (ms). 0 = follow the global topbar range. */
export const MONITORS_RANGE_OPTIONS = [
  { labelKey: "aiObsMonitors.filter.rangeGlobal", value: 0 },
  { labelKey: "aiObsMonitors.filter.range1h", value: 3_600_000 },
  { labelKey: "aiObsMonitors.filter.range6h", value: 21_600_000 },
  { labelKey: "aiObsMonitors.filter.range24h", value: 86_400_000 },
  { labelKey: "aiObsMonitors.filter.range7d", value: 604_800_000 },
] as const;

export const MONITORS_SEVERITY_OPTIONS = [
  { labelKey: "aiObsMonitors.severity.critical", value: "critical" },
  { labelKey: "aiObsMonitors.severity.warning", value: "warning" },
  { labelKey: "aiObsMonitors.severity.info", value: "info" },
] as const;

export interface MonitorsFilterState {
  rangeMs: number;
  severity: FindingSeverity[];
}

export function useAiObsMonitorsData() {
  const appStore = useAppStore();
  const timeRangeStore = useTimeRangeStore();
  const { fromTime, toTime } = storeToRefs(timeRangeStore);

  const loading = ref(false);
  const findings = ref<AiObsFinding[]>([]);
  const counts = ref<AiObsFindingCounts>({
    total: 0,
    critical: 0,
    warning: 0,
    info: 0,
  });

  const appliedFilter = ref<MonitorsFilterState>({ rangeMs: 0, severity: [] });
  const draftFilter = ref<MonitorsFilterState>({ ...appliedFilter.value });

  function resolveWindow(): { from: number; to: number } {
    const { rangeMs } = appliedFilter.value;
    if (rangeMs > 0) {
      const to = Date.now();
      return { from: to - rangeMs, to };
    }
    return { from: fromTime.value.getTime(), to: toTime.value.getTime() };
  }

  // ── Severity-filtered findings (client-side) ────────────────────────────────
  const filteredFindings = computed(() => {
    const sev = appliedFilter.value.severity;
    if (!sev.length) return findings.value;
    return findings.value.filter((f) => sev.includes(f.severity));
  });

  // ── Derived stat-row values (8 cards, real data) ────────────────────────────
  const costFindings = computed(
    () => findings.value.filter((f) => f.metric === "cost").length,
  );
  const latencyFindings = computed(
    () => findings.value.filter((f) => f.metric === "latency").length,
  );
  const modelsAffected = computed(
    () => new Set(findings.value.map((f) => f.modelId)).size,
  );
  const maxPctChange = computed(() =>
    findings.value.length
      ? Math.max(...findings.value.map((f) => Math.abs(f.pctChange)))
      : 0,
  );

  const stats = computed(() => ({
    total: counts.value.total,
    critical: counts.value.critical,
    warning: counts.value.warning,
    info: counts.value.info,
    cost: costFindings.value,
    latency: latencyFindings.value,
    models: modelsAffected.value,
    maxPct: maxPctChange.value,
  }));

  // ── Chart series (by severity / by metric) ──────────────────────────────────
  const severityBreakdown = computed(() => [
    { key: "critical", value: counts.value.critical },
    { key: "warning", value: counts.value.warning },
    { key: "info", value: counts.value.info },
  ]);
  const metricBreakdown = computed(() => [
    { key: "cost", value: costFindings.value },
    { key: "latency", value: latencyFindings.value },
  ]);

  // ── Fetch ────────────────────────────────────────────────────────────────────
  async function refresh() {
    loading.value = true;
    try {
      const w = resolveWindow();
      const result = await aiObsMonitorsApi.getFindings(w);
      findings.value = result.findings;
      counts.value = result.counts;
    } finally {
      loading.value = false;
    }
  }

  function updateFilter(next: Partial<MonitorsFilterState>) {
    draftFilter.value = { ...draftFilter.value, ...next };
  }
  function applyFilters() {
    appliedFilter.value = { ...draftFilter.value };
    void refresh();
  }
  function resetFilters() {
    draftFilter.value = { rangeMs: 0, severity: [] };
    appliedFilter.value = { ...draftFilter.value };
    void refresh();
  }

  // ── Global auto-refresh ────────────────────────────────────────────────────────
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
    findings,
    filteredFindings,
    counts,
    stats,
    severityBreakdown,
    metricBreakdown,
    draftFilter,
    updateFilter,
    applyFilters,
    resetFilters,
    refresh,
  };
}
