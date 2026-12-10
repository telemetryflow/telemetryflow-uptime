import { ref, computed, h, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { NTag, NProgress } from "naive-ui";
import type { DataTableColumn } from "naive-ui";
import { usePredictiveMaintenanceStore } from "@/store/ai-intelligence";
import { usePermission } from "@/composables/usePermission";
import { usePagination } from "@/composables/usePagination";
import { timeCell } from "@/platform";
import type { Prediction } from "@/types/ai-intelligence";

export function usePredictiveMaintenanceData() {
  const router = useRouter();
  const { t } = useI18n();
  const store = usePredictiveMaintenanceStore();
  const { can } = usePermission();
  const { paginationConfig } = usePagination(20);
  const canWrite = computed(() => can("ai-intelligence:write"));

  const selectedPrediction = ref<Prediction | null>(null);
  const showDetail = ref(false);

  onMounted(async () => {
    await Promise.all([
      store.fetchPredictions(),
      store.fetchHealthScores(),
      store.fetchTimeline(),
    ]);
  });

  const avgHealthScore = computed(() => {
    if (!store.healthScores.length) return "—";
    const avg =
      store.healthScores.reduce((s, h) => s + h.avgHealthScore, 0) /
      store.healthScores.length;
    return `${Math.round(avg)}/100`;
  });

  const statCards = computed(() => [
    {
      label: t("aiIntelligence.predictive.stats.activeModels"),
      value: store.enabledModels.length,
      icon: "carbon:model",
      valueColor: "#3b82f6",
    },
    {
      label: t("aiIntelligence.predictive.stats.criticalResources"),
      value: store.criticalResources.length,
      icon: "carbon:warning-hex-filled",
      valueColor: "#ef4444",
    },
    {
      label: t("aiIntelligence.predictive.stats.highRiskPredictions"),
      value: store.predictions.filter((p) => p.failureProbability > 0.7).length,
      icon: "carbon:forecast-hail",
      valueColor: "#f59e0b",
    },
    {
      label: t("aiIntelligence.predictive.stats.avgHealthScore"),
      value: avgHealthScore.value,
      icon: "carbon:health-cross",
      valueColor: "#22c55e",
    },
  ]);

  function healthStatusType(
    status: string,
  ): "default" | "success" | "warning" | "error" | "info" {
    const map: Record<string, "default" | "success" | "warning" | "error" | "info"> = {
      healthy: "success",
      warning: "warning",
      degrading: "warning",
      critical: "error",
      failing: "error",
    };
    return map[status] ?? "default";
  }

  function probabilityColor(prob: number): string {
    if (prob >= 0.7) return "#ef4444";
    if (prob >= 0.4) return "#f59e0b";
    return "#22c55e";
  }

  function openDetail(row: Prediction) {
    selectedPrediction.value = row;
    showDetail.value = true;
  }

  const columns = computed<DataTableColumn<Prediction>[]>(() => [
    {
      title: t("aiIntelligence.predictive.columns.time"),
      subtitle: t("aiIntelligence.predictive.columns.timeSub"),
      key: "timestamp",
      width: 155,
      render: (row) => timeCell(row.timestamp),
    },
    {
      title: t("aiIntelligence.predictive.columns.resource"),
      subtitle: t("aiIntelligence.predictive.columns.resourceSub"),
      key: "resourceIdentifier",
      ellipsis: { tooltip: true },
      render: (row) =>
        h(
          "div",
          {
            style: "display:flex;align-items:center;gap:6px;cursor:pointer",
            onClick: () => openDetail(row),
          },
          [
            h(NTag, { size: "small", type: "info" }, { default: () => row.resourceType }),
            h("span", { style: "font-size:12px" }, row.resourceIdentifier),
          ],
        ),
    },
    {
      title: t("aiIntelligence.predictive.columns.horizon"),
      subtitle: t("aiIntelligence.predictive.columns.horizonSub"),
      key: "horizon",
      width: 90,
      render: (row) =>
        h(NTag, { size: "small" }, { default: () => row.horizon }),
    },
    {
      title: t("aiIntelligence.predictive.columns.failureProb"),
      subtitle: t("aiIntelligence.predictive.columns.failureProbSub"),
      key: "failureProbability",
      width: 130,
      render: (row) => {
        const pct = Math.round(row.failureProbability * 100);
        return h(NProgress, {
          type: "line",
          percentage: pct,
          color: probabilityColor(row.failureProbability),
          railColor: "rgba(0,0,0,0.08)",
          style: "min-width:80px",
          showIndicator: true,
          indicatorPlacement: "outside",
          height: 8,
        });
      },
    },
    {
      title: t("aiIntelligence.predictive.columns.healthScore"),
      subtitle: t("aiIntelligence.predictive.columns.healthScoreSub"),
      key: "healthScore",
      width: 110,
      render: (row) =>
        h(
          "span",
          {
            style: `font-weight:600;color:${probabilityColor(1 - row.healthScore / 100)};cursor:pointer`,
            onClick: () => openDetail(row),
          },
          `${row.healthScore}/100`,
        ),
    },
    {
      title: t("aiIntelligence.predictive.columns.status"),
      subtitle: t("aiIntelligence.predictive.columns.statusSub"),
      key: "healthStatus",
      width: 100,
      render: (row) =>
        h(
          NTag,
          { type: healthStatusType(row.healthStatus), size: "small" },
          { default: () => row.healthStatus },
        ),
    },
    {
      title: "R²",
      subtitle: t("aiIntelligence.predictive.columns.rSquaredSub"),
      key: "rSquared",
      width: 65,
      render: (row) =>
        h("span", { style: "font-size:12px;opacity:0.7" }, row.rSquared?.toFixed(3) ?? "—"),
    },
  ]);

  return {
    store,
    canWrite,
    paginationConfig,
    router,
    statCards,
    avgHealthScore,
    selectedPrediction,
    showDetail,
    columns,
    openDetail,
  };
}
