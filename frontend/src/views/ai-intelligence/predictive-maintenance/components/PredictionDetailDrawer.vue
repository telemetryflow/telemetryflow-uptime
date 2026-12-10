<script setup lang="ts">
// PredictionDetailDrawer — right-side detail panel built on the shared
// TfoDetailPanel shell (same scheme as the Monitoring detail panels:
// head / stats / body / foot). Shell refactor only: all original prediction
// data + formatting is preserved and simply distributed into TfoDetailPanel's
// slots (stat cards + TfoKeyValueTable sections). Parent contract
// (v-model:show + :prediction + @summarize) is unchanged.
import { NProgress } from "naive-ui";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import { TfoSectionLabel } from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import { computed, watch, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import { formatDateTime } from "@/utils/format";
import { usePredictiveMaintenanceStore } from "@/store/ai-intelligence";
import { usePermission } from "@/composables/usePermission";
import { useLayoutStore } from "@/platform/stores/layout";
import type { Prediction } from "@/types/ai-intelligence";

const props = defineProps<{
  show: boolean;
  prediction: Prediction | null;
}>();

const emit = defineEmits<{
  (e: "update:show", val: boolean): void;
  (e: "summarize", prediction: Prediction): void;
}>();

const { t } = useI18n();
const store = usePredictiveMaintenanceStore();
const { can } = usePermission();
const canWrite = computed(() => can("ai-intelligence:write"));

// Bridge the parent's v-model:show with TfoDetailPanel's layout-store open
// state so the existing index.vue wiring keeps working without changes.
const layoutStore = useLayoutStore();
watch(
  () => props.show,
  (v) => layoutStore.toggleDetailPanel(v),
  { immediate: true },
);
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && props.show) emit("update:show", false);
  },
);
onUnmounted(() => {
  if (props.show) layoutStore.toggleDetailPanel(false);
});

type Accent = "success" | "warning" | "error" | "default";

function healthStatusType(status: string): Accent {
  const map: Record<string, Accent> = {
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

const probabilityAccent = computed<Accent>(() => {
  const p = props.prediction?.failureProbability ?? 0;
  if (p >= 0.7) return "error";
  if (p >= 0.4) return "warning";
  return "success";
});

const overviewRows = computed<ColorKeyValueRow[]>(() => {
  const p = props.prediction;
  if (!p) return [];
  return [
    { key: t("aiIntelligence.predictive.detail.overview.resourceType"), value: p.resourceType, icon: "carbon:categories", iconColor: "#8b5cf6" },
    { key: t("aiIntelligence.predictive.detail.overview.resource"), value: p.resourceIdentifier, icon: "carbon:bare-metal-server", iconColor: "#6366f1", mono: true },
    { key: t("aiIntelligence.predictive.detail.overview.algorithm"), value: p.algorithm, icon: "carbon:machine-learning-model", iconColor: "#0ea5e9" },
    { key: t("aiIntelligence.predictive.detail.overview.horizon"), value: p.horizon, icon: "carbon:forecast-lightning", iconColor: "#14b8a6" },
    { key: t("aiIntelligence.predictive.detail.overview.timestamp"), value: formatDateTime(p.timestamp), icon: "carbon:time", iconColor: "#f59e0b", mono: true },
  ];
});

const metricRows = computed<ColorKeyValueRow[]>(() => {
  const p = props.prediction;
  if (!p) return [];
  return [
    { key: t("aiIntelligence.predictive.detail.metrics.predictedValue"), value: p.predictedValue.toFixed(2), icon: "carbon:chart-line", iconColor: "#06b6d4", mono: true },
    { key: t("aiIntelligence.predictive.detail.metrics.confidenceUpper"), value: p.confidenceUpper.toFixed(2), icon: "carbon:chart-maximum", iconColor: "#22c55e", mono: true },
    { key: t("aiIntelligence.predictive.detail.metrics.confidenceLower"), value: p.confidenceLower.toFixed(2), icon: "carbon:chart-minimum", iconColor: "#f59e0b", mono: true },
    { key: t("aiIntelligence.predictive.detail.metrics.rSquared"), value: p.rSquared?.toFixed(4) ?? "—", icon: "carbon:analytics", iconColor: "#8b5cf6", mono: true },
    {
      key: t("aiIntelligence.predictive.detail.metrics.timeToFailure"),
      value: p.timeToFailureSeconds
        ? (p.timeToFailureSeconds / 3600).toFixed(1) + "h"
        : "—",
      icon: "carbon:hourglass",
      iconColor: "#ef4444",
      mono: true,
    },
  ];
});

const labelRows = computed<ColorKeyValueRow[]>(() => {
  const labels = props.prediction?.labels;
  if (!labels) return [];
  return Object.entries(labels).map(([key, value]) => ({
    key,
    value,
    icon: "carbon:tag",
    iconColor: "#14b8a6",
    mono: true,
  }));
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('aiIntelligence.predictive.detail.title')"
    icon="carbon:forecast-lightning"
  >
    <!-- Stats row: failure probability, predicted value, health score, status -->
    <template
      v-if="prediction"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:warning-alt"
        :accent="probabilityAccent"
        :value-color="probabilityColor(prediction.failureProbability)"
        :label="t('aiIntelligence.predictive.detail.stats.failureProbability')"
        :value="`${Math.round(prediction.failureProbability * 100)}%`"
      />
      <TfoStatCard
        size="small"
        icon="carbon:chart-line"
        accent="info"
        value-color="#06b6d4"
        :label="t('aiIntelligence.predictive.detail.stats.predictedValue')"
        :value="prediction.predictedValue.toFixed(2)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:meter"
        :accent="healthStatusType(prediction.healthStatus)"
        :value-color="probabilityColor(1 - prediction.healthScore / 100)"
        :label="t('aiIntelligence.predictive.detail.stats.healthScore')"
        :value="`${prediction.healthScore}/100`"
      />
      <TfoStatCard
        size="small"
        icon="carbon:health-cross"
        :accent="healthStatusType(prediction.healthStatus)"
        :label="t('aiIntelligence.predictive.detail.stats.healthStatus')"
        :value="prediction.healthStatus"
      />
    </template>

    <!-- Body -->
    <template v-if="prediction">
      <!-- Overview -->
      <TfoKeyValueColor
        :title="t('aiIntelligence.predictive.detail.sections.overview')"
        icon="carbon:information"
        :rows="overviewRows"
      />

      <!-- Failure Probability -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:warning-alt"
          :label="t('aiIntelligence.predictive.detail.sections.failureProbability')"
        />
        <NProgress
          type="line"
          :percentage="Math.round(prediction.failureProbability * 100)"
          :color="probabilityColor(prediction.failureProbability)"
          :height="12"
          :border-radius="6"
          indicator-placement="inside"
        />
      </div>

      <!-- Prediction Metrics -->
      <TfoKeyValueColor
        :title="t('aiIntelligence.predictive.detail.sections.predictionMetrics')"
        icon="carbon:analytics"
        :rows="metricRows"
      />

      <!-- Labels -->
      <TfoKeyValueColor
        v-if="labelRows.length"
        :title="t('aiIntelligence.predictive.detail.sections.labels')"
        icon="carbon:tag-group"
        :rows="labelRows"
      />
    </template>

    <!-- Footer -->
    <template
      v-if="prediction"
      #foot
    >
      <TfoButton
        v-if="canWrite"
        variant="secondary"
        size="sm"
        @click="emit('summarize', prediction)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:ai-governance" />
        </template>
        {{ t('aiIntelligence.predictive.detail.actions.aiSummary') }}
      </TfoButton>
      <TfoButton
        variant="ghost"
        @click="emit('update:show', false)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/predictive-maintenance/components/PredictionDetailDrawer.scss"></style>
