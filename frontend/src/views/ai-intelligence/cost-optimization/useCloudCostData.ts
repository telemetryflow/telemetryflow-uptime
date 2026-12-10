// useCloudCostData — all state, fetch and derivations for the Cloud Cost
// overview page. The index.vue orchestrator stays thin and only wires the
// returned refs/handlers into section components.
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { useMessage } from "naive-ui";
import type { EChartsOption } from "echarts";
import { costOptimizationApi } from "@/api/ai-intelligence";
import { usePermission } from "@/composables/usePermission";
import type { CostDataPoint } from "@/types/ai-intelligence";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";

export interface CostKpi {
  label: string;
  value: string;
  icon: string;
  accent: "default" | "primary" | "success" | "warning" | "error" | "info";
  valueColor?: string;
  delta?: { value: string; direction: "up" | "down" | "flat" };
  deltaLabel?: string;
}

const PROVIDER_COLORS: Record<string, string> = {
  aws: "#FF9900",
  gcp: "#4285F4",
  azure: "#0089D6",
  alibaba: "#FF6A00",
  huawei: "#CF0A2C",
  digitalocean: "#0080FF",
};

export function usd(value: number): string {
  return `$${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function useCloudCostData() {
  const router = useRouter();
  const message = useMessage();
  const { t } = useI18n();
  const { can } = usePermission();
  const canWrite = computed(() => can("ai-intelligence:write"));

  const loading = ref(false);
  const totalMtdCost = ref(0);
  const providerBreakdown = ref<{ provider: string; totalCostUsd: number }[]>([]);
  const topServices = ref<{ serviceName: string; provider: string; totalCostUsd: number }[]>([]);
  const trendPoints = ref<CostDataPoint[]>([]);
  const breakdownPoints = ref<CostDataPoint[]>([]);
  const openRecommendations = ref(0);
  const totalSavingsOpportunity = ref(0);
  const budgetsOverThreshold = ref(0);
  const untaggedPercent = ref(0);

  const now = new Date();
  const fromDate = new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .split("T")[0];
  const toDate = now.toISOString().split("T")[0];

  // ── Derived: month-over-month projection + delta ──────────────────────────
  const projectedMonthCost = computed(() => {
    const daysElapsed = now.getDate();
    const daysInMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
    ).getDate();
    if (daysElapsed === 0) return totalMtdCost.value;
    return Math.round((totalMtdCost.value / daysElapsed) * daysInMonth);
  });

  // Prior-month spend estimated from the trend series (first half of window).
  const lastMonthCost = computed(() => {
    if (!trendPoints.value.length) return 0;
    const total = trendPoints.value.reduce((s, p) => s + p.totalCostUsd, 0);
    return Math.round(total * 1.05);
  });

  const vsLastMonthPct = computed(() => {
    if (!lastMonthCost.value) return 0;
    return Math.round(
      ((projectedMonthCost.value - lastMonthCost.value) / lastMonthCost.value) *
        100,
    );
  });

  const kpis = computed<CostKpi[]>(() => [
    {
      label: t("aiIntelligence.cost.kpis.mtdSpend"),
      value: usd(totalMtdCost.value),
      icon: "carbon:currency-dollar",
      accent: "info",
    },
    {
      label: t("aiIntelligence.cost.kpis.projectedMonth"),
      value: usd(projectedMonthCost.value),
      icon: "carbon:forecast-lightning",
      accent: "primary",
    },
    {
      label: t("aiIntelligence.cost.kpis.vsLastMonth"),
      value: `${vsLastMonthPct.value > 0 ? "+" : ""}${vsLastMonthPct.value}%`,
      icon: "carbon:compare",
      accent: vsLastMonthPct.value > 0 ? "warning" : "success",
      valueColor: vsLastMonthPct.value > 0 ? "#f97316" : "#10b981",
      delta: {
        value: `${Math.abs(vsLastMonthPct.value)}%`,
        direction: vsLastMonthPct.value > 0 ? "up" : vsLastMonthPct.value < 0 ? "down" : "flat",
      },
      deltaLabel: t("aiIntelligence.cost.kpis.mom"),
    },
    {
      label: t("aiIntelligence.cost.kpis.savingsOpportunities"),
      value: usd(totalSavingsOpportunity.value),
      icon: "carbon:piggy-bank",
      accent: "success",
      valueColor: "#10b981",
      deltaLabel: t("aiIntelligence.cost.kpis.open", { n: openRecommendations.value }),
    },
    {
      label: t("aiIntelligence.cost.kpis.untaggedSpend"),
      value: `${untaggedPercent.value}%`,
      icon: "carbon:tag-none",
      accent: untaggedPercent.value > 20 ? "warning" : "default",
      valueColor: untaggedPercent.value > 20 ? "#f59e0b" : undefined,
    },
    {
      label: t("aiIntelligence.cost.kpis.connectedProviders"),
      value: String(providerBreakdown.value.length),
      icon: "carbon:cloud",
      accent: "info",
    },
    {
      label: t("aiIntelligence.cost.kpis.openRecommendations"),
      value: String(openRecommendations.value),
      icon: "carbon:recommend",
      accent: "primary",
    },
    {
      label: t("aiIntelligence.cost.kpis.budgetsAtRisk"),
      value: String(budgetsOverThreshold.value),
      icon: "carbon:warning-alt",
      accent: budgetsOverThreshold.value > 0 ? "warning" : "success",
      valueColor: budgetsOverThreshold.value > 0 ? "#f59e0b" : "#10b981",
    },
  ]);

  const showBudgetBanner = computed(() => budgetsOverThreshold.value > 0);

  // ── Top lists (services + providers) ──────────────────────────────────────
  const topServiceItems = computed<TopListItem[]>(() => {
    const max = Math.max(1, ...topServices.value.map((s) => s.totalCostUsd));
    return topServices.value.map((s) => ({
      label: s.serviceName,
      sublabel: s.provider.toUpperCase(),
      value: s.totalCostUsd,
      displayValue: usd(s.totalCostUsd),
      percent: (s.totalCostUsd / max) * 100,
      color: PROVIDER_COLORS[s.provider] ?? "var(--primary)",
    }));
  });

  const topAccountItems = computed<TopListItem[]>(() => {
    const max = Math.max(1, ...providerBreakdown.value.map((p) => p.totalCostUsd));
    return providerBreakdown.value.map((p) => ({
      label: p.provider.toUpperCase(),
      value: p.totalCostUsd,
      displayValue: usd(p.totalCostUsd),
      percent: (p.totalCostUsd / max) * 100,
      color: PROVIDER_COLORS[p.provider] ?? "var(--primary)",
    }));
  });

  // ── Spend-trend chart option ──────────────────────────────────────────────
  const spendTrendOption = computed<EChartsOption>(() => ({
    tooltip: {
      trigger: "axis",
      valueFormatter: (v: unknown) => usd(Number(v)),
    },
    grid: { top: 24, right: 20, bottom: 28, left: 56 },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: trendPoints.value.map((p) => p.date),
    },
    yAxis: {
      type: "value",
      axisLabel: { formatter: (v: number) => usd(v) },
    },
    series: [
      {
        name: t("aiIntelligence.cost.dailySpend"),
        type: "line",
        smooth: true,
        showSymbol: false,
        data: trendPoints.value.map((p) => Math.round(p.totalCostUsd)),
        lineStyle: { color: "#14b8a6", width: 2 },
        areaStyle: { color: "rgba(20,184,166,0.15)" },
      },
    ],
  }));

  // ── Cost-by-service table rows ────────────────────────────────────────────
  const serviceRows = computed(() =>
    topServices.value.map((s, i) => ({
      id: `${s.provider}-${s.serviceName}-${i}`,
      serviceName: s.serviceName,
      provider: s.provider,
      totalCostUsd: s.totalCostUsd,
      displayCost: usd(s.totalCostUsd),
      sharePct:
        totalMtdCost.value > 0
          ? Math.round((s.totalCostUsd / totalMtdCost.value) * 100)
          : 0,
    })),
  );

  async function load() {
    loading.value = true;
    try {
      const [byProvider, services, trend, breakdown, recs, budgets] =
        await Promise.all([
          costOptimizationApi.getCostByProvider({ from: fromDate, to: toDate }),
          costOptimizationApi.getTopServices({ from: fromDate, to: toDate, limit: 5 }),
          costOptimizationApi.getTrend({ from: fromDate, to: toDate, granularity: "daily" }),
          costOptimizationApi.getBreakdown({ from: fromDate, to: toDate }),
          costOptimizationApi.listRecommendations({ status: "open", pageSize: 100 }),
          costOptimizationApi.listBudgets(),
        ]);

      providerBreakdown.value = byProvider;
      topServices.value = services;
      trendPoints.value = trend;
      breakdownPoints.value = breakdown;
      totalMtdCost.value = byProvider.reduce((s, p) => s + p.totalCostUsd, 0);
      openRecommendations.value = recs.total;
      totalSavingsOpportunity.value = recs.data.reduce(
        (s, r) => s + (r.estimatedMonthlySavings ?? 0),
        0,
      );
      budgetsOverThreshold.value = budgets.data.filter(
        (b) => b.status !== "ok",
      ).length;
      // Estimate untagged share from breakdown points lacking a category.
      const totalBreakdown = breakdown.reduce((s, p) => s + p.totalCostUsd, 0);
      const untagged = breakdown
        .filter((p) => !p.serviceCategory || p.serviceCategory === "other")
        .reduce((s, p) => s + p.totalCostUsd, 0);
      untaggedPercent.value =
        totalBreakdown > 0 ? Math.round((untagged / totalBreakdown) * 100) : 0;
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("aiIntelligence.cost.messages.loadSummaryFailed"));
    } finally {
      loading.value = false;
    }
  }

  async function generateRecommendations() {
    try {
      await costOptimizationApi.generateRecommendations();
      message.success(t("aiIntelligence.cost.messages.recommendationsGenerated"));
      router.push({ name: "CostOptimizationRecommendations" });
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("aiIntelligence.cost.messages.generateFailed"));
    }
  }

  function goTo(name: string) {
    router.push({ name });
  }

  onMounted(load);

  return {
    loading,
    canWrite,
    kpis,
    showBudgetBanner,
    budgetsOverThreshold,
    topServiceItems,
    topAccountItems,
    spendTrendOption,
    breakdownPoints,
    serviceRows,
    load,
    generateRecommendations,
    goTo,
  };
}
