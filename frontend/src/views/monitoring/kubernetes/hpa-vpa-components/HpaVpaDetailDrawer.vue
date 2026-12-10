<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// HpaVpaDetailDrawer — right-side detail panel for a K8s autoscaler, built on
// the shared TfoDetailPanel shell (same scheme as PodDetailDrawer). Content is
// distributed into TfoDetailPanel's stats / body / foot slots. Key/value blocks
// use TfoKeyValueTable; a replicas overview chart lives in a TfoSectionCard;
// raw JSON uses the shared TfoRawJson via HpaVpaDetailRawJson.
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
import type { HpaRow } from "./types";

interface Props {
  show: boolean;
  selected: HpaRow | null;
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

const statusMeta = computed(() => {
  const s = props.selected?.status;
  switch (s) {
    case "ok":
      return { accent: "success" as const, color: "#22c55e", icon: "carbon:checkmark-filled", label: t("monitoring.kubernetes.hpaVpa.statusOk") };
    case "scaling":
      return { accent: "info" as const, color: "#3b82f6", icon: "carbon:arrow-up", label: t("monitoring.kubernetes.hpaVpa.statusScaling") };
    case "maxed":
      return { accent: "warning" as const, color: "#f59e0b", icon: "carbon:warning-alt-filled", label: t("monitoring.kubernetes.hpaVpa.statusMaxed") };
    case "blocked":
      return { accent: "error" as const, color: "#ef4444", icon: "carbon:close-filled", label: t("monitoring.kubernetes.hpaVpa.statusBlocked") };
    default:
      return { accent: "info" as const, color: "#3b82f6", icon: "carbon:meter", label: "" };
  }
});

const replicaOption = computed<EChartsOption>(() => {
  const row = props.selected;
  if (!row) return { xAxis: { type: "value" }, yAxis: { type: "category" }, series: [] };
  // No tooltip override — TfoChart injects the standard themed, unit-aware tooltip.
  return {
    xAxis: { type: "value", minInterval: 1 },
    yAxis: {
      type: "category",
      data: [
        t("monitoring.kubernetes.hpaVpa.replicaMax"),
        t("monitoring.kubernetes.hpaVpa.replicaDesired"),
        t("monitoring.kubernetes.hpaVpa.replicaMin"),
      ],
    },
    series: [
      {
        type: "bar",
        barWidth: 18,
        data: [
          { value: row.max, itemStyle: { color: "#f59e0b" } },
          { value: row.desired, itemStyle: { color: "#3b82f6" } },
          { value: row.min, itemStyle: { color: "#22c55e" } },
        ],
        label: { show: true, position: "right" },
      },
    ],
  };
});

const autoscalerRows = computed<ColorKeyValueRow[]>(() => {
  const row = props.selected;
  if (!row) return [];
  return [
    { key: t("monitoring.kubernetes.shared.colName"), value: row.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.kubernetes.shared.colNamespace"), value: row.namespace, icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t("monitoring.kubernetes.hpaVpa.colTarget"), value: row.target, icon: "carbon:need", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.kubernetes.hpaVpa.colMetric"), value: row.metric, icon: "carbon:meter", iconColor: "#6366f1" },
    { key: t("monitoring.kubernetes.shared.colStatus"), value: statusMeta.value.label, icon: "carbon:pulse", iconColor: statusMeta.value.color, valueColor: statusMeta.value.color },
    { key: t("monitoring.kubernetes.hpaVpa.colLastScale"), value: formatDateTime(row.lastScale), icon: "carbon:time", iconColor: "#94a3b8", mono: true },
  ];
});

const scalingRows = computed<ColorKeyValueRow[]>(() => {
  const row = props.selected;
  if (!row) return [];
  return [
    { key: t("monitoring.kubernetes.hpaVpa.colCurrent"), value: row.current, icon: "carbon:meter", iconColor: "#3b82f6" },
    { key: t("monitoring.kubernetes.hpaVpa.replicaDesired"), value: row.desired, icon: "carbon:copy", iconColor: "#06b6d4" },
    { key: t("monitoring.kubernetes.hpaVpa.replicaMin"), value: row.min, icon: "carbon:chart-minimum", iconColor: "#22c55e" },
    { key: t("monitoring.kubernetes.hpaVpa.replicaMax"), value: row.max, icon: "carbon:chart-maximum", iconColor: "#f59e0b" },
  ];
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="selected?.name || t('monitoring.kubernetes.hpaVpa.detailTitle')"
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
        icon="carbon:meter"
        accent="primary"
        value-color="#3b82f6"
        :label="t('monitoring.kubernetes.hpaVpa.colCurrent')"
        :value="selected.current"
      />
      <TfoStatCard
        size="small"
        icon="carbon:copy"
        accent="info"
        value-color="#06b6d4"
        :label="t('monitoring.kubernetes.hpaVpa.replicaDesired')"
        :value="selected.desired"
      />
      <TfoStatCard
        size="small"
        icon="carbon:chart-maximum"
        accent="warning"
        value-color="#8b5cf6"
        :label="t('monitoring.kubernetes.hpaVpa.colReplicas')"
        :value="`${selected.min}–${selected.max}`"
      />
    </template>

    <!-- Body -->
    <template v-if="selected">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :class="selected.status"
      >
        <TfoIcon :icon="statusMeta.icon" />
        <span><strong>{{ statusMeta.label }}</strong> - {{ selected.name }}</span>
      </div>

      <!-- Replica Overview -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.hpaVpa.replicaOverview')"
        icon="carbon:chart-bar"
        v-model:collapsed="trendsCollapsed"
      >
        <TfoChartPanel
          widget-id="K8S10139"
          signal="metrics"
          icon="chart-bar"
          unit=""
          :title="t('monitoring.kubernetes.hpaVpa.replicaOverview')"
          :subtitle="t('monitoring.kubernetes.hpaVpa.replicaOverviewSub')"
          :description="t('monitoring.kubernetes.hpaVpa.replicaOverview')"
          :height="CHART_HEIGHT_MINI"
          :option="replicaOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
      </TfoSectionCard>

      <!-- Autoscaler Information -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.shared.basicInformation')"
        icon="carbon:information"
        :rows="autoscalerRows"
      />

      <!-- Scaling Configuration -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.hpaVpa.scalingSection')"
        icon="carbon:meter"
        :rows="scalingRows"
      />

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.hpaVpa.rawJsonTitle')"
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
