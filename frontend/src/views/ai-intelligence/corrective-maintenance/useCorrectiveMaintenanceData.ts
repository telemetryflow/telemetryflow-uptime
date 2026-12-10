import { ref, computed, h, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import { timeCell } from "@/platform";
import { NTag, useMessage } from "naive-ui";
import type { DataTableColumn } from "naive-ui";

/** Augmented column that adds the `subtitle` caption supported by TfoDataTable. */
type Col<T> = DataTableColumn<T> & { subtitle?: string };
import { useAIIntelligenceStore } from "@/store/ai-intelligence";
import { usePermission } from "@/composables/usePermission";
import { usePagination } from "@/composables/usePagination";
import type { RemediationPlan } from "@/types/ai-intelligence";

export function useCorrectiveMaintenanceData() {
  const { t } = useI18n();
  const store = useAIIntelligenceStore();
  const message = useMessage();
  const { can } = usePermission();
  const { paginationConfig } = usePagination(15);

  const canWrite = computed(() => can("ai-intelligence:write"));
  const showApprovalModal = ref(false);
  const showTriggerModal = ref(false);
  const showDetail = ref(false);
  const approvalAction = ref<"approve" | "reject">("approve");

  onMounted(async () => {
    await Promise.all([store.fetchPlans(), store.fetchRemediationStats()]);
  });

  const avgLatency = computed(() => {
    const plans = store.plans.filter((p) => p.llmLatencyMs);
    if (!plans.length) return "—";
    const avg = plans.reduce((s, p) => s + (p.llmLatencyMs ?? 0), 0) / plans.length;
    return `${Math.round(avg)}ms`;
  });

  const statCards = computed(() => [
    {
      label: t("aiIntelligence.correctiveMaintenance.stats.totalPlans"),
      value: store.remediationStats?.total ?? 0,
      icon: "carbon:document-tasks",
      valueColor: "#3b82f6",
    },
    {
      label: t("aiIntelligence.correctiveMaintenance.stats.pendingApproval"),
      value: store.remediationStats?.pendingApproval ?? 0,
      icon: "carbon:task-approved",
      valueColor: "#f59e0b",
    },
    {
      label: t("aiIntelligence.correctiveMaintenance.stats.successRate"),
      value: `${store.remediationStats?.successRate ?? 0}%`,
      icon: "carbon:checkmark-outline",
      valueColor: "#22c55e",
    },
    {
      label: t("aiIntelligence.correctiveMaintenance.stats.avgLlmLatency"),
      value: avgLatency.value,
      icon: "carbon:time",
      valueColor: "#06b6d4",
    },
  ]);

  function statusType(status: string) {
    const map: Record<string, "default" | "warning" | "success" | "error" | "info"> = {
      proposed: "warning",
      approved: "info",
      executing: "info",
      completed: "success",
      failed: "error",
      rejected: "default",
    };
    return map[status] ?? "default";
  }

  function riskType(risk: string) {
    const map: Record<string, "default" | "warning" | "error"> = {
      low: "default",
      medium: "warning",
      high: "error",
    };
    return map[risk] ?? "default";
  }

  function triggerIcon(type: string) {
    const map: Record<string, string> = {
      anomaly: "carbon:warning-hex",
      prediction: "carbon:machine-learning-model",
      alert: "carbon:notification",
      manual: "carbon:user",
    };
    return map[type] ?? "carbon:document";
  }

  const columns = computed<Col<RemediationPlan>[]>(() => [
    {
      title: t("aiIntelligence.correctiveMaintenance.columns.trigger"),
      subtitle: t("aiIntelligence.correctiveMaintenance.columns.triggerSub"),
      key: "triggerType",
      width: 110,
      render: (row) =>
        h("div", { style: "display:flex;align-items:center;gap:6px" }, [
          h(TfoIcon, { icon: triggerIcon(row.triggerType), size: 16 }),
          h("span", { style: "text-transform:capitalize" }, row.triggerType),
        ]),
    },
    {
      title: t("aiIntelligence.correctiveMaintenance.columns.title.title"),
      subtitle: t("aiIntelligence.correctiveMaintenance.columns.title.subtitle"),
      key: "title",
      ellipsis: { tooltip: true },
      render: (row) =>
        h(
          "span",
          {
            style: "cursor:pointer;color:var(--n-text-color-3)",
            onClick: () => openDetail(row),
          },
          row.title,
        ),
    },
    {
      title: t("aiIntelligence.correctiveMaintenance.columns.risk"),
      subtitle: t("aiIntelligence.correctiveMaintenance.columns.riskSub"),
      key: "riskLevel",
      width: 90,
      render: (row) =>
        h(NTag, { type: riskType(row.riskLevel), size: "small" }, { default: () => row.riskLevel }),
    },
    {
      title: t("aiIntelligence.correctiveMaintenance.columns.status"),
      subtitle: t("aiIntelligence.correctiveMaintenance.columns.statusSub"),
      key: "status",
      width: 120,
      render: (row) =>
        h(NTag, { type: statusType(row.status), size: "small" }, { default: () => row.status }),
    },
    {
      title: t("aiIntelligence.correctiveMaintenance.columns.model.title"),
      subtitle: t("aiIntelligence.correctiveMaintenance.columns.model.subtitle"),
      key: "llmModel",
      width: 140,
      render: (row) => h("span", { style: "font-size:12px;opacity:0.7" }, row.llmModel ?? "—"),
    },
    {
      title: t("aiIntelligence.correctiveMaintenance.columns.created"),
      subtitle: t("aiIntelligence.correctiveMaintenance.columns.createdSub"),
      key: "createdAt",
      width: 150,
      render: (row) => timeCell(row.createdAt),
    },
    {
      title: t("aiIntelligence.correctiveMaintenance.columns.action"),
      subtitle: t("aiIntelligence.correctiveMaintenance.columns.actionSub"),
      key: "actions",
      align: "center",
      width: 160,
      render: (row) => {
        const actions: {
          key: string;
          icon: string;
          label: string;
          variant?: "default" | "primary" | "danger";
          disabled?: boolean;
        }[] = [];
        if (row.status === "proposed" && canWrite.value) {
          actions.push(
            {
              key: "approve",
              icon: "checkmark-filled",
              label: t("aiIntelligence.correctiveMaintenance.actions.approve"),
              variant: "primary",
            },
            {
              key: "reject",
              icon: "close",
              label: t("aiIntelligence.correctiveMaintenance.actions.reject"),
              variant: "danger",
            },
          );
        } else {
          actions.push({
            key: "view",
            icon: "magnify",
            label: t("aiIntelligence.correctiveMaintenance.actions.view"),
          });
        }
        return h(TfoTableActions, {
          actions,
          onAction: (key: string) => {
            if (key === "approve") openApproval(row, "approve");
            else if (key === "reject") openApproval(row, "reject");
            else if (key === "view") openDetail(row);
          },
        });
      },
    },
  ]);

  function openDetail(plan: RemediationPlan) {
    store.selectPlan(plan);
    showDetail.value = true;
  }

  function openApproval(plan: RemediationPlan, action: "approve" | "reject") {
    store.selectPlan(plan);
    approvalAction.value = action;
    showApprovalModal.value = true;
  }

  async function handleApprovalDone(comment?: string) {
    if (!store.selectedPlan) return;
    try {
      if (approvalAction.value === "approve") {
        await store.approvePlan(store.selectedPlan.id);
        message.success(t("aiIntelligence.correctiveMaintenance.messages.planApproved"));
      } else {
        await store.rejectPlan(store.selectedPlan.id, comment);
        message.success(t("aiIntelligence.correctiveMaintenance.messages.planRejected"));
      }
      showApprovalModal.value = false;
      store.fetchRemediationStats();
    } catch (err: unknown) {
      message.error(
        err instanceof Error
          ? err.message
          : t("aiIntelligence.correctiveMaintenance.messages.actionFailed"),
      );
    }
  }

  async function handleGenerated() {
    showTriggerModal.value = false;
    await Promise.all([store.fetchPlans(), store.fetchRemediationStats()]);
    message.success(t("aiIntelligence.correctiveMaintenance.messages.planGenerated"));
  }

  return {
    store,
    canWrite,
    showApprovalModal,
    showTriggerModal,
    showDetail,
    approvalAction,
    statCards,
    paginationConfig,
    columns,
    openDetail,
    openApproval,
    handleApprovalDone,
    handleGenerated,
  };
}
