<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// ClusterDetailDrawer — right-side detail panel built on the shared
// TfoDetailPanel shell (same design scheme as the Agent Monitoring detail
// panel and the K8S Nodes detail drawer: .detail-panel > head / stats / body
// / foot). Stats render as TfoStatCard, cluster info as a TfoKeyValueTable,
// and the raw JSON viewer is the shared TfoRawJson (via ClusterDetailRawJson).
import { computed, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import type { ColorKeyValueRow } from "@/platform";
import { TfoButton } from "@/platform";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { useKubernetesStore } from "@/store/kubernetes";
import type { EChartsOption } from "echarts";
import { buildK8sTrendOption } from "../shared/k8sChartOption";
import type { TimeSeriesData } from "@/composables/useKubernetesData";
import type { K8sClusterDto } from "@/api/kubernetes";

const props = defineProps<{
  selectedCluster: K8sClusterDto | null;
  statusType: "success" | "warning" | "error" | "default" | "info";
  statusLabel: string;
  providerIcon: string;
  providerLabel: string;
  keyHint: string;
}>();

const show = defineModel<boolean>("show", { default: false });

// Bridge v-model:show with TfoDetailPanel's layout-store open state so the
// existing clusters.vue wiring keeps working (mirrors NodeDetailDrawer).
const { t } = useI18n();
const layoutStore = useLayoutStore();
watch(
  () => show.value,
  (v) => layoutStore.toggleDetailPanel(v),
  { immediate: true },
);
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && show.value) show.value = false;
  },
);

const statusAccent = computed<"success" | "warning" | "error" | "info" | "primary">(() => {
  if (props.statusType === "default") return "primary";
  return props.statusType;
});

const statusColor = computed(() => {
  const map: Record<string, string> = {
    success: "#22c55e",
    warning: "#f59e0b",
    error: "#ef4444",
    info: "#3b82f6",
    default: "#94a3b8",
  };
  return map[props.statusType] ?? "#94a3b8";
});

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const c = props.selectedCluster;
  if (!c) return [];
  return [
    { key: t('monitoring.kubernetes.clusters.clusterId'), value: c.id, icon: "carbon:fingerprint", iconColor: "#6366f1", mono: true },
    { key: t('monitoring.kubernetes.shared.colName'), value: c.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t('monitoring.kubernetes.clusters.displayName'), value: c.displayName ?? "—", icon: "carbon:string-text", iconColor: "#14b8a6" },
    { key: t('monitoring.kubernetes.clusters.provider'), value: props.providerLabel, icon: "carbon:cloud", iconColor: "#8b5cf6" },
    { key: t('monitoring.kubernetes.clusters.region'), value: c.region ?? "—", icon: "carbon:location", iconColor: "#22c55e" },
    { key: t('monitoring.kubernetes.clusters.k8sVersion'), value: c.version ?? "—", icon: "carbon:version", iconColor: "#f59e0b", mono: true },
    { key: t('monitoring.kubernetes.clusters.apiServerUrl'), value: c.apiServerUrl ?? "—", icon: "carbon:api", iconColor: "#0ea5e9", mono: true },
    { key: t('monitoring.kubernetes.shared.colStatus'), value: props.statusLabel, icon: "carbon:pulse", iconColor: statusColor.value, valueColor: statusColor.value },
    { key: t('monitoring.kubernetes.clusters.apiKey'), value: props.keyHint, icon: "carbon:password", iconColor: "#f43f5e", mono: true },
    { key: t('monitoring.kubernetes.clusters.created'), value: c.createdAt, icon: "carbon:time", iconColor: "#94a3b8", mono: true },
    { key: t('monitoring.kubernetes.clusters.updated'), value: c.updatedAt, icon: "carbon:update-now", iconColor: "#94a3b8", mono: true },
  ];
});

// Raw JSON payload for TfoRawJsonSection (widen the typed DTO to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.selectedCluster ?? {}) as unknown as Record<string, unknown>,
);

// ── Trends: selected cluster's metrics over time ────────────────────────────
// Bind to the SAME real store series the main clusters page charts (K8S10001 /
// K8S10002) consume. The previous implementation filtered `*ByInstance` series
// by [cluster.name, displayName, id], but those series are keyed by NODE names
// (see useKubernetesData.mock.ts:428/447 — `name: instance`), never by the
// cluster identifier, so every filter matched nothing and each chart collapsed
// to a fabricated flat-zero line (looked "empty"). TFO renders one cluster's
// overview context, so we bind the cluster-wide aggregate directly.
const k8sStore = useKubernetesStore();
const {
  clusterCpuUtilization,
  clusterMemoryUtilization,
  cpuByInstance,
  memoryByInstance,
  networkByInstance,
  diskByNode,
} = storeToRefs(k8sStore);
const trendsCollapsed = ref(false);

function toLineOption(series: TimeSeriesData[], emptyName: string): EChartsOption {
  // AGT10013 / K8S10001-standard trend builder — no tooltip/grid/legend/dataZoom
  // overrides (TfoChart injects the TFO standard stack). No fabricated data: an
  // empty source yields a single empty-data series so the axes still render.
  const src = series.length ? series : [{ name: emptyName, data: [] }];
  return buildK8sTrendOption(
    src.map((s) => ({
      name: s.name ?? "",
      data: (s.data ?? []) as [number, number][],
      color: s.color,
    })),
  );
}

const cpuTrendOption = computed<EChartsOption>(() =>
  toLineOption(
    clusterCpuUtilization.value.length
      ? clusterCpuUtilization.value
      : cpuByInstance.value,
    t("monitoring.kubernetes.shared.cpuUsage"),
  ),
);
const memoryTrendOption = computed<EChartsOption>(() =>
  toLineOption(
    clusterMemoryUtilization.value.length
      ? clusterMemoryUtilization.value
      : memoryByInstance.value,
    t("monitoring.kubernetes.shared.memoryUsage"),
  ),
);
const diskTrendOption = computed<EChartsOption>(() =>
  toLineOption(diskByNode.value, t("monitoring.kubernetes.shared.diskUsage")),
);
const networkTrendOption = computed<EChartsOption>(() =>
  toLineOption(
    networkByInstance.value,
    t("monitoring.kubernetes.shared.networkTraffic"),
  ),
);
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.kubernetes.clusters.detailTitle')"
    icon="carbon:network-enterprise"
  >
    <!-- Stats row -->
    <template
      v-if="selectedCluster"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:status-resolved"
        :accent="statusAccent"
        :value-color="statusColor"
        :label="t('monitoring.kubernetes.shared.colStatus')"
        :value="statusLabel"
      />
      <TfoStatCard
        size="small"
        icon="carbon:bare-metal-server"
        accent="primary"
        value-color="#3b82f6"
        :label="t('monitoring.kubernetes.clusters.nodes')"
        :value="selectedCluster.nodeCount"
      />
      <TfoStatCard
        size="small"
        icon="carbon:container-software"
        accent="info"
        value-color="#8b5cf6"
        :label="t('monitoring.kubernetes.shared.pods')"
        :value="selectedCluster.podCount"
      />
      <TfoStatCard
        size="small"
        icon="carbon:layers"
        accent="warning"
        value-color="#f59e0b"
        :label="t('monitoring.kubernetes.ingress.statNamespaces')"
        :value="selectedCluster.namespaceCount"
      />
    </template>

    <!-- Body -->
    <template v-if="selectedCluster">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :class="statusType"
      >
        <TfoIcon
          :icon="providerIcon"
        />
        <span>{{ selectedCluster.displayName ?? selectedCluster.name }}</span>
      </div>

      <!-- Trends -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.shared.resourceUsageTrends')"
        icon="carbon:chart-line"
        v-model:collapsed="trendsCollapsed"
      >
        <div class="grid grid--2">
          <TfoChartPanel
            widget-id="K8S10100"
            signal="metrics"
            unit="%"
            :title="t('monitoring.kubernetes.shared.cpuUsage')"
            :subtitle="t('monitoring.kubernetes.shared.cpuUsage')"
            :description="t('monitoring.kubernetes.shared.cpuUsage')"
            icon="carbon:chart-line"
            :height="CHART_HEIGHT_MINI"
            :option="cpuTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10101"
            signal="metrics"
            unit="%"
            :title="t('monitoring.kubernetes.shared.memoryUsage')"
            :subtitle="t('monitoring.kubernetes.shared.memoryUsage')"
            :description="t('monitoring.kubernetes.shared.memoryUsage')"
            icon="carbon:chart-line"
            :height="CHART_HEIGHT_MINI"
            :option="memoryTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10103"
            signal="metrics"
            unit="%"
            :title="t('monitoring.kubernetes.shared.diskUsage')"
            :subtitle="t('monitoring.kubernetes.shared.diskUsage')"
            :description="t('monitoring.kubernetes.shared.diskUsage')"
            icon="carbon:data-volume"
            :height="CHART_HEIGHT_MINI"
            :option="diskTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10102"
            signal="metrics"
            unit="B/s"
            :title="t('monitoring.kubernetes.shared.networkTraffic')"
            :subtitle="t('monitoring.kubernetes.shared.networkTraffic')"
            :description="t('monitoring.kubernetes.shared.networkTraffic')"
            icon="carbon:chart-line"
            :height="CHART_HEIGHT_MINI"
            :option="networkTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
        </div>
      </TfoSectionCard>

      <!-- Basic Information -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.clusters.clusterInfo')"
        icon="carbon:information"
        :rows="infoRows"
      />

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.clusters.rawJsonTitle')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <!-- Footer -->
    <template
      v-if="selectedCluster"
      #foot
    >
      <TfoButton
        variant="ghost"
        size="sm"
        @click="show = false"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style
  scoped
  lang="scss"
  src="@/styles/sfc/views/monitoring/kubernetes/clusters-components/ClusterDetailDrawer.scss"
></style>
