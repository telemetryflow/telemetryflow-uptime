// useCostBudgetsData — state, fetch and CRUD handlers for cost budgets.
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useMessage } from "naive-ui";
import { costOptimizationApi } from "@/api/ai-intelligence";
import { usePermission } from "@/composables/usePermission";
import type {
  CostBudget,
  CreateCostBudgetRequest,
} from "@/types/ai-intelligence";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import { usd } from "./useCloudCostData";

export const PERIOD_OPTIONS = [
  { label: "Daily", value: "daily" },
  { label: "Weekly", value: "weekly" },
  { label: "Monthly", value: "monthly" },
  { label: "Quarterly", value: "quarterly" },
  { label: "Annual", value: "annual" },
];

const STATUS_COLOR: Record<string, string> = {
  ok: "#10b981",
  warning: "#f59e0b",
  critical: "#ef4444",
};

function emptyForm(): Partial<CreateCostBudgetRequest> {
  return {
    name: "",
    amount: 1000,
    currency: "USD",
    period: "monthly",
    scope: {},
    thresholds: [
      { level: "warning", percentage: 80 },
      { level: "critical", percentage: 100 },
    ],
  };
}

export function spendPercent(budget: CostBudget): number {
  if (!budget.amount) return 0;
  return Math.min(100, Math.round((budget.currentSpend / budget.amount) * 100));
}

export function useCostBudgetsData() {
  const message = useMessage();
  const { t } = useI18n();
  const { can } = usePermission();
  const canWrite = computed(() => can("ai-intelligence:write"));

  const loading = ref(false);
  const budgets = ref<CostBudget[]>([]);
  const showModal = ref(false);
  const editingId = ref<string | null>(null);
  const formModel = ref<Partial<CreateCostBudgetRequest>>(emptyForm());

  const exceededCount = computed(
    () => budgets.value.filter((b) => b.status !== "ok").length,
  );

  const statCards = computed(() => {
    const list = budgets.value;
    const totalBudgeted = list.reduce((s, b) => s + (b.amount ?? 0), 0);
    const totalSpend = list.reduce((s, b) => s + (b.currentSpend ?? 0), 0);
    return [
      {
        label: t("aiIntelligence.cost.budgets.stats.total"),
        value: String(list.length),
        icon: "carbon:chart-bar",
        accent: "info" as const,
      },
      {
        label: t("aiIntelligence.cost.budgets.stats.overThreshold"),
        value: String(exceededCount.value),
        icon: "carbon:warning-alt",
        accent: exceededCount.value > 0 ? ("warning" as const) : ("success" as const),
        valueColor: exceededCount.value > 0 ? "#f59e0b" : "#10b981",
      },
      {
        label: t("aiIntelligence.cost.budgets.stats.budgeted"),
        value: usd(totalBudgeted),
        icon: "carbon:currency-dollar",
        accent: "primary" as const,
      },
      {
        label: t("aiIntelligence.cost.budgets.stats.spend"),
        value: usd(totalSpend),
        icon: "carbon:meter",
        accent: "default" as const,
      },
    ];
  });

  const utilizationItems = computed<TopListItem[]>(() =>
    [...budgets.value]
      .sort((a, b) => spendPercent(b) - spendPercent(a))
      .map((b) => ({
        label: b.name,
        sublabel: `${b.period} · ${usd(b.currentSpend)} / ${usd(b.amount)}`,
        value: spendPercent(b),
        displayValue: `${spendPercent(b)}%`,
        percent: spendPercent(b),
        color: STATUS_COLOR[b.status] ?? "var(--primary)",
      })),
  );

  async function load() {
    loading.value = true;
    try {
      const resp = await costOptimizationApi.listBudgets();
      budgets.value = resp.data;
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("aiIntelligence.cost.budgets.messages.loadFailed"));
    } finally {
      loading.value = false;
    }
  }

  function openCreate() {
    editingId.value = null;
    formModel.value = emptyForm();
    showModal.value = true;
  }

  function openEdit(budget: CostBudget) {
    editingId.value = budget.id;
    formModel.value = {
      name: budget.name,
      amount: budget.amount,
      currency: budget.currency,
      period: budget.period,
      scope: budget.scope,
      thresholds: budget.thresholds,
    };
    showModal.value = true;
  }

  async function save() {
    try {
      if (editingId.value) {
        await costOptimizationApi.updateBudget(editingId.value, formModel.value);
        message.success(t("aiIntelligence.cost.budgets.messages.updated"));
      } else {
        await costOptimizationApi.createBudget(
          formModel.value as CreateCostBudgetRequest,
        );
        message.success(t("aiIntelligence.cost.budgets.messages.created"));
      }
      showModal.value = false;
      load();
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("aiIntelligence.cost.budgets.messages.saveFailed"));
    }
  }

  async function remove(id: string) {
    try {
      await costOptimizationApi.deleteBudget(id);
      message.success(t("aiIntelligence.cost.budgets.messages.deleted"));
      load();
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("aiIntelligence.cost.budgets.messages.deleteFailed"));
    }
  }

  onMounted(load);

  return {
    loading,
    canWrite,
    budgets,
    showModal,
    editingId,
    formModel,
    exceededCount,
    statCards,
    utilizationItems,
    load,
    openCreate,
    openEdit,
    save,
    remove,
  };
}
