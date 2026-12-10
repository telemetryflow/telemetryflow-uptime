<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// ResourceDetailDrawer — right-side detail panel (shared TfoDetailPanel shell)
// for a single workload's resource footprint: CPU/memory requests vs limits,
// pod count, utilization and health.
//
// DATA NOTE: the snapshot payload (per-workload cpuRequests/memRequests/
// podCount/utilization) has no time series, so the "Resource Usage Trends"
// charts (K8S10330-K8S10333) fetch REAL per-workload history from the backend
// ClickHouse endpoint (getResourceTopologyTrends) when a workload is selected.
// On an empty response the axes render with no data (no fabrication).
import { computed, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { buildK8sTrendOption } from "../shared/k8sChartOption";
import { TfoButton, TfoChartPanel, TfoSectionCard } from "@/platform";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { ColorKeyValueRow } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import { useAppStore, useKubernetesStore } from "@/store";
import {
  getResourceTopologyTrends,
  type TrendPoint,
} from "@/api/kubernetes-state";
import type { ResourceWorkloadRow } from "./types";

function utilColor(u: number): string {
  return u >= 80 ? "#ef4444" : u >= 50 ? "#f59e0b" : "#22c55e";
}
const STATUS_COLOR: Record<string, string> = {
  healthy: "#22c55e",
  degraded: "#f59e0b",
  unhealthy: "#ef4444",
  unknown: "#94a3b8",
};

interface Props {
  show: boolean;
  selected: ResourceWorkloadRow | null;
}
const props = defineProps<Props>();
const emit = defineEmits<{ "update:show": [value: boolean] }>();

const { t } = useI18n();

// Raw JSON payload for TfoRawJsonSection (widen the typed row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.selected ?? {}) as unknown as Record<string, unknown>,
);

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

// --- Trends (compact 4-chart 2×2, AGT10013 mini pattern) -------------------
// Real per-workload history from the backend ClickHouse endpoint, fetched when
// a workload is selected + on global time-range change. Empty response → empty
// series (axes render, no fabrication).
const trendsCollapsed = ref(false);
const trendsLoading = ref(false);
const cpuSeries = ref<TrendPoint[]>([]);
const memorySeries = ref<TrendPoint[]>([]);
const podCountSeries = ref<TrendPoint[]>([]);
const utilizationSeries = ref<TrendPoint[]>([]);

const appStore = useAppStore();
const k8sStore = useKubernetesStore();
const { selectedClusterId } = storeToRefs(k8sStore);
const { globalTimeRange } = storeToRefs(appStore);

function clearSeries(): void {
  cpuSeries.value = [];
  memorySeries.value = [];
  podCountSeries.value = [];
  utilizationSeries.value = [];
}

async function loadTrends(): Promise<void> {
  const r = props.selected;
  const clusterId = selectedClusterId.value;
  if (!r || !clusterId) {
    clearSeries();
    return;
  }
  trendsLoading.value = true;
  try {
    const res = await getResourceTopologyTrends({
      clusterId,
      namespace: r.namespace,
      workload: r.node, // `node` holds the workload NAME
      kind: r.kind,
      start: globalTimeRange.value.start,
      end: globalTimeRange.value.end,
    });
    cpuSeries.value = res.cpu;
    memorySeries.value = res.memory;
    podCountSeries.value = res.podCount;
    utilizationSeries.value = res.utilization;
  } catch {
    clearSeries();
  } finally {
    trendsLoading.value = false;
  }
}

watch(
  () => props.selected,
  (v) => {
    if (v && props.show) void loadTrends();
    else clearSeries();
  },
);
watch(
  () => [globalTimeRange.value.start, globalTimeRange.value.end],
  () => {
    if (props.selected && props.show) void loadTrends();
  },
);
watch(
  () => props.show,
  (v) => {
    if (v && props.selected) void loadTrends();
  },
);

const cpuTrendOption = computed<EChartsOption>(() =>
  buildK8sTrendOption([
    { name: t("monitoring.kubernetes.resourceTopology.trendCpu"), data: cpuSeries.value, color: "#6366f1" },
  ]),
);
const memoryTrendOption = computed<EChartsOption>(() =>
  buildK8sTrendOption([
    { name: t("monitoring.kubernetes.resourceTopology.trendMemory"), data: memorySeries.value, color: "#8b5cf6" },
  ]),
);
const podCountTrendOption = computed<EChartsOption>(() =>
  buildK8sTrendOption([
    { name: t("monitoring.kubernetes.resourceTopology.trendPods"), data: podCountSeries.value, color: "#0ea5e9" },
  ]),
);
const utilizationTrendOption = computed<EChartsOption>(() =>
  buildK8sTrendOption([
    { name: t("monitoring.kubernetes.resourceTopology.trendUtilization"), data: utilizationSeries.value, color: "#22c55e" },
  ]),
);

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const r = props.selected;
  if (!r) return [];
  return [
    { key: t("monitoring.kubernetes.resourceTopology.colNode"), value: r.node, icon: "carbon:bare-metal-server", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.kubernetes.shared.colNamespace"), value: r.namespace, icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t("monitoring.kubernetes.shared.colKind"), value: r.kind, icon: "carbon:cube", iconColor: "#6366f1" },
    { key: t("monitoring.kubernetes.shared.colStatus"), value: r.status, icon: "carbon:pulse", iconColor: STATUS_COLOR[r.status] ?? STATUS_COLOR.unknown, valueColor: STATUS_COLOR[r.status] ?? STATUS_COLOR.unknown },
    { key: t("monitoring.kubernetes.resourceTopology.colPodCount"), value: r.podCount, icon: "carbon:container-software", iconColor: "#0ea5e9" },
    { key: t("monitoring.kubernetes.resourceTopology.colUtilization"), value: `${r.utilization}%`, icon: "carbon:meter", iconColor: utilColor(r.utilization), valueColor: utilColor(r.utilization) },
  ];
});

const cpuRows = computed<ColorKeyValueRow[]>(() => {
  const r = props.selected;
  if (!r) return [];
  return [
    { key: t("monitoring.kubernetes.resourceTopology.colCpuRequests"), value: `${r.cpuRequests}m`, icon: "carbon:chip", iconColor: "#6366f1", mono: true },
    { key: t("monitoring.kubernetes.resourceTopology.colCpuLimits"), value: `${r.cpuLimits}m`, icon: "carbon:chip", iconColor: "#a5b4fc", mono: true },
  ];
});

const memRows = computed<ColorKeyValueRow[]>(() => {
  const r = props.selected;
  if (!r) return [];
  return [
    { key: t("monitoring.kubernetes.resourceTopology.colMemRequests"), value: `${r.memRequests} Mi`, icon: "carbon:memory", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.kubernetes.resourceTopology.colMemLimits"), value: `${r.memLimits} Mi`, icon: "carbon:memory", iconColor: "#c4b5fd", mono: true },
  ];
});
</script>

<template>
  <TfoDetailPanel
    :title="selected?.node ?? ''"
    icon="carbon:chart-treemap"
  >
    <!-- KPI strip: 4 small stat cards → 2×2 via the detail-panel stats shell -->
    <template
      v-if="selected"
      #stats
    >
      <TfoStatCard
        size="small"
        :label="t('monitoring.kubernetes.resourceTopology.colUtilization')"
        :value="`${selected.utilization}%`"
        icon="carbon:meter"
        :value-color="utilColor(selected.utilization)"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.kubernetes.resourceTopology.colPodCount')"
        :value="String(selected.podCount)"
        icon="carbon:cube"
        :value-color="STATUS_COLOR[selected.status] ?? STATUS_COLOR.unknown"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.kubernetes.resourceTopology.colCpuRequests')"
        :value="`${selected.cpuRequests}m`"
        icon="carbon:chip"
        value-color="#3b82f6"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.kubernetes.resourceTopology.colMemRequests')"
        :value="`${selected.memRequests} Mi`"
        icon="carbon:memory"
        value-color="#22c55e"
      />
    </template>

    <template v-if="selected">
      <!-- Resource Usage Trends (2×2 AGT10013 mini charts, one section card) -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.resourceTopology.trendsSection')"
        icon="carbon:chart-line"
        v-model:collapsed="trendsCollapsed"
      >
        <div class="grid grid--2">
          <TfoChartPanel
            widget-id="K8S10330"
            signal="metrics"
            icon="carbon:chip"
            unit="mCore"
            :title="t('monitoring.kubernetes.resourceTopology.trendCpu')"
            :subtitle="t('monitoring.kubernetes.resourceTopology.trendCpuSub')"
            :description="t('monitoring.kubernetes.resourceTopology.trendCpuDesc')"
            :height="CHART_HEIGHT_MINI"
            :option="cpuTrendOption"
            :loading="trendsLoading"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10331"
            signal="metrics"
            icon="carbon:memory"
            unit="Mi"
            :title="t('monitoring.kubernetes.resourceTopology.trendMemory')"
            :subtitle="t('monitoring.kubernetes.resourceTopology.trendMemorySub')"
            :description="t('monitoring.kubernetes.resourceTopology.trendMemoryDesc')"
            :height="CHART_HEIGHT_MINI"
            :option="memoryTrendOption"
            :loading="trendsLoading"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10332"
            signal="metrics"
            icon="carbon:container-software"
            unit=""
            :title="t('monitoring.kubernetes.resourceTopology.trendPods')"
            :subtitle="t('monitoring.kubernetes.resourceTopology.trendPodsSub')"
            :description="t('monitoring.kubernetes.resourceTopology.trendPodsDesc')"
            :height="CHART_HEIGHT_MINI"
            :option="podCountTrendOption"
            :loading="trendsLoading"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10333"
            signal="metrics"
            icon="carbon:meter"
            unit="%"
            :title="t('monitoring.kubernetes.resourceTopology.trendUtilization')"
            :subtitle="t('monitoring.kubernetes.resourceTopology.trendUtilizationSub')"
            :description="t('monitoring.kubernetes.resourceTopology.trendUtilizationDesc')"
            :height="CHART_HEIGHT_MINI"
            :option="utilizationTrendOption"
            :loading="trendsLoading"
            show-query-bar
            :query-collapsed="true"
          />
        </div>
      </TfoSectionCard>

      <TfoKeyValueColor :title="t('monitoring.kubernetes.shared.viewDetails')" icon="carbon:information" :rows="infoRows" />
      <TfoKeyValueColor :title="t('monitoring.kubernetes.resourceTopology.cpuAllocation')" icon="carbon:chip" :rows="cpuRows" />
      <TfoKeyValueColor :title="t('monitoring.kubernetes.resourceTopology.memoryAllocation')" icon="carbon:memory" :rows="memRows" />

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.resourceTopology.rawJson')"
        :title="t('monitoring.kubernetes.resourceTopology.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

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
