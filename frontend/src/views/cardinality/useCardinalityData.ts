/**
 * useCardinalityData — owns ALL state/data logic for the Cardinality Explorer.
 *
 *  - Overview stat fetching (/api/v2/cardinality/overview)
 *  - Profiles / usage / recommendations list fetching + client filter state
 *  - Stat-panel cards via useStatPanelsFromRegistry (CRD20001–CRD20008)
 *  - Client-derived ECharts options (columns by tier / by capability)
 *  - Column-detail drawer state (/api/v2/cardinality/columns/:table/:column)
 *  - Global auto-refresh wired to useAppStore().refreshInterval
 */
import { computed, ref, onMounted, onUnmounted, watch } from "vue";
import type { EChartsOption } from "echarts";
import { useAppStore } from "@/store";
import { useTimeRangeStore } from "@/platform/stores/time-range";
import { useLayoutStore } from "@/platform/stores/layout";
import { storeToRefs } from "pinia";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { usePermission } from "@/composables/usePermission";
import {
  cardinalityApi,
  type CardinalityOverview,
  type CardinalityProfile,
  type FilterUsage,
  type CardinalityRecommendation,
  type CardinalityChange,
  type CardinalityColumnDetail,
} from "@/api/cardinality";

export interface CardinalityFilterState {
  search: string;
  capability: string; // "" | capability
  signal: string; // "" | signal
  tier: string; // "" | T1..T5
}

const TIER_ORDER = ["T1", "T2", "T3", "T4", "T5"];

export function useCardinalityData() {
  const appStore = useAppStore();
  const timeRangeStore = useTimeRangeStore();
  const layoutStore = useLayoutStore();
  const { fromTime, toTime } = storeToRefs(timeRangeStore);

  const loading = ref(false);
  const overview = ref<CardinalityOverview>({
    trackedColumns: 0,
    tablesTracked: 0,
    capabilitiesTracked: 0,
    t1Count: 0,
    t2Count: 0,
    t3Count: 0,
    t4Count: 0,
    t5Count: 0,
    topGrowerColumn: "",
    topGrowerTable: "",
    topGrowerGrowthPct: 0,
  });
  const profiles = ref<CardinalityProfile[]>([]);
  const usage = ref<FilterUsage[]>([]);
  const recommendations = ref<CardinalityRecommendation[]>([]);
  const changes = ref<CardinalityChange[]>([]);

  // Wave 4: approve/reject are gated on cardinality:manage.
  const { can } = usePermission();
  const canManage = computed(() => can("cardinality:manage"));
  const decidingKey = ref<string | null>(null);

  const filterState = ref<CardinalityFilterState>({
    search: "",
    capability: "",
    signal: "",
    tier: "",
  });

  // Distinct dropdown options derived from the loaded profiles.
  const capabilityOptions = computed(() => {
    const set = new Set<string>();
    for (const p of profiles.value) if (p.collectorCapability) set.add(p.collectorCapability);
    return [...set].sort();
  });
  const signalOptions = computed(() => {
    const set = new Set<string>();
    for (const p of profiles.value) if (p.signalType) set.add(p.signalType);
    return [...set].sort();
  });

  function passesFilter(p: { collectorCapability: string; signalType: string; tableName: string; columnName: string; tier?: string }): boolean {
    const { search, capability, signal, tier } = filterState.value;
    if (capability && p.collectorCapability !== capability) return false;
    if (signal && p.signalType !== signal) return false;
    if (tier && p.tier && p.tier !== tier) return false;
    if (search) {
      const hay = `${p.tableName} ${p.columnName}`.toLowerCase();
      if (!hay.includes(search.trim().toLowerCase())) return false;
    }
    return true;
  }

  const filteredProfiles = computed(() => profiles.value.filter((p) => passesFilter(p)));
  const filteredUsage = computed(() => usage.value.filter((u) => passesFilter(u)));
  const filteredRecommendations = computed(() =>
    recommendations.value.filter((r) =>
      passesFilter({ ...r, signalType: "", tier: r.currentTier }),
    ),
  );

  // ── Stat panels (8 cards, real data + guaranteed non-empty fallback) ──────────
  const statCards = useStatPanelsFromRegistry(
    ["CRD20001", "CRD20002", "CRD20003", "CRD20004", "CRD20005", "CRD20006", "CRD20007", "CRD20008"],
    {
      CRD20001: computed(() => overview.value.trackedColumns || profiles.value.length),
      CRD20002: computed(
        () => overview.value.tablesTracked || new Set(profiles.value.map((p) => p.tableName)).size,
      ),
      CRD20003: computed(
        () =>
          overview.value.capabilitiesTracked ||
          new Set(profiles.value.map((p) => p.collectorCapability)).size,
      ),
      CRD20004: computed(() => overview.value.t1Count),
      CRD20005: computed(() => overview.value.t2Count),
      CRD20006: computed(() => overview.value.t3Count),
      CRD20007: computed(() => overview.value.t4Count),
      CRD20008: computed(() => overview.value.t5Count),
    },
    {},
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

  // ── Client-derived chart options ──────────────────────────────────────────────
  const tierChartOption = computed<EChartsOption>(() => {
    const counts = TIER_ORDER.map(
      (tier) => filteredProfiles.value.filter((p) => p.tier === tier).length,
    );
    return {
      tooltip: { trigger: "axis" },
      xAxis: { type: "category", data: TIER_ORDER },
      yAxis: { type: "value" },
      series: [{ name: "Columns", type: "bar", data: counts }],
    };
  });

  const capabilityChartOption = computed<EChartsOption>(() => {
    const byCap = new Map<string, number>();
    for (const p of filteredProfiles.value) {
      byCap.set(p.collectorCapability, (byCap.get(p.collectorCapability) ?? 0) + 1);
    }
    const entries = [...byCap.entries()].sort((a, b) => b[1] - a[1]);
    return {
      tooltip: { trigger: "axis" },
      xAxis: { type: "category", data: entries.map((e) => e[0]) },
      yAxis: { type: "value" },
      series: [{ name: "Columns", type: "bar", data: entries.map((e) => e[1]) }],
    };
  });

  // ── Column detail drawer (open state owned by the layout store) ──────────────
  const detailLoading = ref(false);
  const detail = ref<CardinalityColumnDetail | null>(null);

  async function openDetail(row: { tableName: string; columnName: string }) {
    layoutStore.toggleDetailPanel(true);
    detailLoading.value = true;
    detail.value = null;
    try {
      detail.value = await cardinalityApi.getColumnDetail(
        row.tableName,
        row.columnName,
        fromTime.value,
        toTime.value,
      );
    } finally {
      detailLoading.value = false;
    }
  }

  function closeDetail() {
    layoutStore.toggleDetailPanel(false);
  }

  // ── Fetch ─────────────────────────────────────────────────────────────────────
  async function refresh() {
    loading.value = true;
    try {
      const from = fromTime.value;
      const to = toTime.value;
      const [ov, prof, use, recs, chg] = await Promise.all([
        cardinalityApi.getOverview(from, to),
        cardinalityApi.getProfiles({ from, to, limit: 500 }),
        cardinalityApi.getUsage({ from, to, limit: 500 }),
        cardinalityApi.getRecommendations(from, to),
        cardinalityApi.getChanges(),
      ]);
      overview.value = ov;
      profiles.value = prof.data;
      usage.value = use.data;
      recommendations.value = recs;
      changes.value = chg;
    } finally {
      loading.value = false;
    }
  }

  // ── Approve / reject workflow (Wave 4 — audited, nothing auto-applied) ────────
  function decisionKey(row: { tableName: string; columnName: string }): string {
    return `${row.tableName}.${row.columnName}`;
  }

  async function decide(
    row: { tableName: string; columnName: string },
    action: "approve" | "reject",
  ) {
    if (!canManage.value) return;
    decidingKey.value = decisionKey(row);
    try {
      const input = {
        tableName: row.tableName,
        columnName: row.columnName,
        from: fromTime.value,
        to: toTime.value,
      };
      if (action === "approve") {
        await cardinalityApi.approveRecommendation(input);
      } else {
        await cardinalityApi.rejectRecommendation(input);
      }
      const [recs, chg] = await Promise.all([
        cardinalityApi.getRecommendations(fromTime.value, toTime.value),
        cardinalityApi.getChanges(),
      ]);
      recommendations.value = recs;
      changes.value = chg;
    } finally {
      decidingKey.value = null;
    }
  }

  const approveRecommendation = (row: { tableName: string; columnName: string }) =>
    decide(row, "approve");
  const rejectRecommendation = (row: { tableName: string; columnName: string }) =>
    decide(row, "reject");

  function handleFilterUpdate(next: Partial<CardinalityFilterState>) {
    filterState.value = { ...filterState.value, ...next };
  }

  // Apply re-runs the fetch with the current filter state (lists are filtered
  // client-side and stay reactive). Refresh resets the filter to defaults and
  // reloads the data.
  function applyFilters() {
    void refresh();
  }
  function resetFilters() {
    filterState.value = { search: "", capability: "", signal: "", tier: "" };
    void refresh();
  }

  // ── Global auto-refresh ─────────────────────────────────────────────────────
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
  watch([fromTime, toTime], () => void refresh());

  return {
    loading,
    overview,
    profiles,
    usage,
    recommendations,
    changes,
    canManage,
    decidingKey,
    approveRecommendation,
    rejectRecommendation,
    filteredProfiles,
    filteredUsage,
    filteredRecommendations,
    filterState,
    capabilityOptions,
    signalOptions,
    mappedStatCards,
    tierChartOption,
    capabilityChartOption,
    detailLoading,
    detail,
    openDetail,
    closeDetail,
    refresh,
    handleFilterUpdate,
    applyFilters,
    resetFilters,
  };
}
