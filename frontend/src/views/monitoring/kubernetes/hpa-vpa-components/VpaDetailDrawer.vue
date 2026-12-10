<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// VpaDetailDrawer — right-side detail panel for a K8s VerticalPodAutoscaler,
// built on the shared TfoDetailPanel shell. Mirrors HpaVpaDetailDrawer exactly:
// stats slot (4 TfoStatCard), status banner, a recommendation-bounds chart in a
// TfoSectionCard, TfoKeyValueColor info + recommendation blocks, and raw JSON.
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoButton } from "@/platform";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { formatDateTime } from "@/utils/format";
import type { VpaRow } from "./types";

interface Props {
  show: boolean;
  selected: VpaRow | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();

// Raw JSON payload for TfoRawJsonSection (widen the typed row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.selected ?? {}) as unknown as Record<string, unknown>,
);

// Bridge the parent's v-model:show with TfoDetailPanel's layout-store open
// state so the drawer opens/closes consistently with the rest of the module.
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

const trendsCollapsed = ref(false);

// Map VPA status → the shared status-banner classes (ok/scaling/maxed/blocked)
// reused from HpaVpaDetailDrawer.scss so no new stylesheet is needed.
const statusMeta = computed(() => {
  const s = props.selected?.status;
  switch (s) {
    case "applied":
      return { accent: "success" as const, banner: "ok", color: "#22c55e", icon: "carbon:checkmark-filled", label: t("monitoring.kubernetes.hpaVpa.vpaStatusApplied") };
    case "recommended":
      return { accent: "info" as const, banner: "scaling", color: "#3b82f6", icon: "carbon:idea", label: t("monitoring.kubernetes.hpaVpa.vpaStatusRecommended") };
    case "off":
      return { accent: "warning" as const, banner: "maxed", color: "#f59e0b", icon: "carbon:pause", label: t("monitoring.kubernetes.hpaVpa.vpaStatusOff") };
    case "blocked":
      return { accent: "error" as const, banner: "blocked", color: "#ef4444", icon: "carbon:close-filled", label: t("monitoring.kubernetes.hpaVpa.vpaStatusBlocked") };
    default:
      return { accent: "info" as const, banner: "scaling", color: "#3b82f6", icon: "carbon:scale", label: "" };
  }
});

// Parse a Kubernetes CPU quantity (e.g. "250m", "1", "1500m") into millicores
// for the bounds chart. Memory quantities are shown as-is (bounds text only).
function cpuToMillicores(q: string): number {
  if (!q) return 0;
  const trimmed = q.trim();
  if (trimmed.endsWith("m")) return Number.parseFloat(trimmed.slice(0, -1)) || 0;
  return (Number.parseFloat(trimmed) || 0) * 1000;
}

const recommendationOption = computed<EChartsOption>(() => {
  const row = props.selected;
  if (!row) return { xAxis: { type: "value" }, yAxis: { type: "category" }, series: [] };
  // No tooltip override — TfoChart injects the standard themed, unit-aware tooltip.
  return {
    xAxis: { type: "value", minInterval: 1, name: "mCPU" },
    yAxis: {
      type: "category",
      data: [
        t("monitoring.kubernetes.hpaVpa.vpaCpuUpper"),
        t("monitoring.kubernetes.hpaVpa.vpaCpuTarget"),
        t("monitoring.kubernetes.hpaVpa.vpaCpuLower"),
      ],
    },
    series: [
      {
        type: "bar",
        barWidth: 18,
        data: [
          { value: cpuToMillicores(row.cpuUpper), itemStyle: { color: "#f59e0b" } },
          { value: cpuToMillicores(row.cpuTarget), itemStyle: { color: "#3b82f6" } },
          { value: cpuToMillicores(row.cpuLower), itemStyle: { color: "#22c55e" } },
        ],
        label: { show: true, position: "right" },
      },
    ],
  };
});

const updateModeLabel = computed(() => {
  const m = props.selected?.updateMode;
  switch (m) {
    case "Off": return t("monitoring.kubernetes.hpaVpa.updateModeOff");
    case "Initial": return t("monitoring.kubernetes.hpaVpa.updateModeInitial");
    case "Recreate": return t("monitoring.kubernetes.hpaVpa.updateModeRecreate");
    case "Auto": return t("monitoring.kubernetes.hpaVpa.updateModeAuto");
    default: return "";
  }
});

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const row = props.selected;
  if (!row) return [];
  return [
    { key: t("monitoring.kubernetes.shared.colName"), value: row.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.kubernetes.shared.colNamespace"), value: row.namespace, icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t("monitoring.kubernetes.hpaVpa.colTarget"), value: row.target, icon: "carbon:need", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.kubernetes.hpaVpa.colUpdateMode"), value: updateModeLabel.value, icon: "carbon:settings-adjust", iconColor: "#6366f1" },
    { key: t("monitoring.kubernetes.shared.colStatus"), value: statusMeta.value.label, icon: "carbon:pulse", iconColor: statusMeta.value.color, valueColor: statusMeta.value.color },
    { key: t("monitoring.kubernetes.hpaVpa.colVpaLastUpdate"), value: formatDateTime(row.lastUpdate), icon: "carbon:time", iconColor: "#94a3b8", mono: true },
  ];
});

const resourceRows = computed<ColorKeyValueRow[]>(() => {
  const row = props.selected;
  if (!row) return [];
  return [
    { key: t("monitoring.kubernetes.hpaVpa.vpaCpuTarget"), value: row.cpuTarget, icon: "carbon:chip", iconColor: "#3b82f6", mono: true },
    { key: t("monitoring.kubernetes.hpaVpa.colCpuBounds"), value: `${row.cpuLower} – ${row.cpuUpper}`, icon: "carbon:chart-min-max", iconColor: "#06b6d4", mono: true },
    { key: t("monitoring.kubernetes.hpaVpa.vpaMemTarget"), value: row.memTarget, icon: "carbon:chip", iconColor: "#22c55e", mono: true },
    { key: t("monitoring.kubernetes.hpaVpa.colMemBounds"), value: `${row.memLower} – ${row.memUpper}`, icon: "carbon:chart-min-max", iconColor: "#f59e0b", mono: true },
  ];
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="selected?.name || t('monitoring.kubernetes.hpaVpa.vpaDetailTitle')"
    icon="carbon:scale"
  >
    <!-- Stats row -->
    <template
      v-if="selected"
      #stats
    >
      <TfoStatCard
        size="small"
        :icon="statusMeta.icon"
        :accent="statusMeta.accent"
        :value-color="statusMeta.color"
        :label="t('monitoring.kubernetes.shared.colStatus')"
        :value="statusMeta.label"
      />
      <TfoStatCard
        size="small"
        icon="carbon:settings-adjust"
        accent="primary"
        value-color="#6366f1"
        :label="t('monitoring.kubernetes.hpaVpa.colUpdateMode')"
        :value="updateModeLabel"
      />
      <TfoStatCard
        size="small"
        icon="carbon:chip"
        accent="info"
        value-color="#3b82f6"
        :label="t('monitoring.kubernetes.hpaVpa.vpaCpuTarget')"
        :value="selected.cpuTarget"
      />
      <TfoStatCard
        size="small"
        icon="carbon:chip"
        accent="success"
        value-color="#22c55e"
        :label="t('monitoring.kubernetes.hpaVpa.vpaMemTarget')"
        :value="selected.memTarget"
      />
    </template>

    <!-- Body -->
    <template v-if="selected">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :class="statusMeta.banner"
      >
        <TfoIcon :icon="statusMeta.icon" />
        <span><strong>{{ statusMeta.label }}</strong> - {{ selected.name }}</span>
      </div>

      <!-- CPU Recommendation Overview -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.hpaVpa.vpaRecommendationOverview')"
        icon="carbon:chart-bar"
        v-model:collapsed="trendsCollapsed"
      >
        <TfoChartPanel
          widget-id="K8S10143"
          signal="metrics"
          icon="chart-bar"
          unit="mCPU"
          :title="t('monitoring.kubernetes.hpaVpa.vpaRecommendationOverview')"
          :subtitle="t('monitoring.kubernetes.hpaVpa.vpaRecommendationOverviewSub')"
          :description="t('monitoring.kubernetes.hpaVpa.vpaRecommendationOverview')"
          :height="CHART_HEIGHT_MINI"
          :option="recommendationOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
      </TfoSectionCard>

      <!-- VPA Information -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.shared.basicInformation')"
        icon="carbon:information"
        :rows="infoRows"
      />

      <!-- Resource Recommendations -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.hpaVpa.vpaResourcesSection')"
        icon="carbon:chip"
        :rows="resourceRows"
      />

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.hpaVpa.vpaRawJsonTitle')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <!-- Footer -->
    <template
      v-if="selected"
      #foot
    >
      <TfoButton
        variant="ghost"
        size="sm"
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

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/HpaVpaDetailDrawer.scss"></style>
