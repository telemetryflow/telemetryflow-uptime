// useCostRecommendationsData — state, fetch, filters and status handlers for
// cost-savings recommendations.
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useMessage } from "naive-ui";
import { costOptimizationApi } from "@/api/ai-intelligence";
import { usePermission } from "@/composables/usePermission";
import type { CostRecommendation } from "@/types/ai-intelligence";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import { usd } from "./useCloudCostData";

export const CATEGORY_OPTIONS = [
  { label: "All Categories", value: undefined },
  { label: "Rightsizing", value: "rightsizing" },
  { label: "Commitment", value: "commitment" },
  { label: "Waste", value: "waste" },
  { label: "Architecture", value: "architecture" },
  { label: "Storage", value: "storage" },
  { label: "Network", value: "network" },
  { label: "Scheduling", value: "scheduling" },
];

export const STATUS_OPTIONS = [
  { label: "All Statuses", value: undefined },
  { label: "Open", value: "open" },
  { label: "Accepted", value: "accepted" },
  { label: "Dismissed", value: "dismissed" },
  { label: "Implemented", value: "implemented" },
];

const CATEGORY_COLOR: Record<string, string> = {
  rightsizing: "#6366f1",
  commitment: "#14b8a6",
  waste: "#f59e0b",
  architecture: "#8b5cf6",
  storage: "#06b6d4",
  network: "#0ea5e9",
  scheduling: "#10b981",
};

export function useCostRecommendationsData() {
  const message = useMessage();
  const { t } = useI18n();
  const { can } = usePermission();
  const canWrite = computed(() => can("ai-intelligence:write"));

  const loading = ref(false);
  const generating = ref(false);
  const recommendations = ref<CostRecommendation[]>([]);
  const filterStatus = ref<string | undefined>(undefined);
  const filterCategory = ref<string | undefined>(undefined);

  // Sorted by estimated monthly savings, descending.
  const sortedRecommendations = computed(() =>
    [...recommendations.value].sort(
      (a, b) => (b.estimatedMonthlySavings ?? 0) - (a.estimatedMonthlySavings ?? 0),
    ),
  );

  const totalSavings = computed(() =>
    recommendations.value
      .filter((r) => r.status === "open" || r.status === "accepted")
      .reduce((s, r) => s + (r.estimatedMonthlySavings ?? 0), 0),
  );

  const statCards = computed(() => {
    const list = recommendations.value;
    const openCount = list.filter((r) => r.status === "open").length;
    const implementedCount = list.filter((r) => r.status === "implemented").length;
    return [
      {
        label: t("aiIntelligence.cost.recommendations.stats.total"),
        value: String(list.length),
        icon: "carbon:recommend",
        accent: "info" as const,
      },
      {
        label: t("aiIntelligence.cost.recommendations.stats.open"),
        value: String(openCount),
        icon: "carbon:warning-alt",
        accent: openCount > 0 ? ("warning" as const) : ("default" as const),
        valueColor: openCount > 0 ? "#f59e0b" : undefined,
      },
      {
        label: t("aiIntelligence.cost.recommendations.stats.savings"),
        value: usd(totalSavings.value),
        icon: "carbon:piggy-bank",
        accent: "success" as const,
        valueColor: "#10b981",
      },
      {
        label: t("aiIntelligence.cost.recommendations.stats.implemented"),
        value: String(implementedCount),
        icon: "carbon:checkmark-outline",
        accent: "primary" as const,
      },
    ];
  });

  const topSavingsItems = computed<TopListItem[]>(() => {
    const top = sortedRecommendations.value.slice(0, 5);
    const max = Math.max(1, ...top.map((r) => r.estimatedMonthlySavings ?? 0));
    return top.map((r) => ({
      label: r.title,
      sublabel: r.category,
      value: r.estimatedMonthlySavings ?? 0,
      displayValue: `${usd(r.estimatedMonthlySavings ?? 0)}/mo`,
      percent: ((r.estimatedMonthlySavings ?? 0) / max) * 100,
      color: CATEGORY_COLOR[r.category] ?? "var(--primary)",
    }));
  });

  async function load() {
    loading.value = true;
    try {
      const resp = await costOptimizationApi.listRecommendations({
        status: filterStatus.value,
        category: filterCategory.value,
      });
      recommendations.value = resp.data;
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("aiIntelligence.cost.recommendations.messages.loadFailed"));
    } finally {
      loading.value = false;
    }
  }

  async function generate() {
    generating.value = true;
    try {
      await costOptimizationApi.generateRecommendations();
      message.success(t("aiIntelligence.cost.recommendations.messages.generated"));
      await load();
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("aiIntelligence.cost.recommendations.messages.generateFailed"));
    } finally {
      generating.value = false;
    }
  }

  async function updateStatus(
    id: string,
    status: "accepted" | "dismissed" | "implemented",
  ) {
    try {
      await costOptimizationApi.updateRecommendationStatus(id, status);
      message.success(t("aiIntelligence.cost.recommendations.messages.markedAs", { status }));
      await load();
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("aiIntelligence.cost.recommendations.messages.updateFailed"));
    }
  }

  const apply = (id: string) => updateStatus(id, "accepted");

  onMounted(load);

  return {
    loading,
    generating,
    canWrite,
    filterStatus,
    filterCategory,
    sortedRecommendations,
    totalSavings,
    statCards,
    topSavingsItems,
    load,
    generate,
    updateStatus,
    apply,
  };
}
