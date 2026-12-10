<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// ServiceDetailDrawer — right-side detail panel built on the shared
// TfoDetailPanel shell (same design scheme as the Agent Monitoring /
// NodeDetailDrawer detail panel: head / stats / body / foot). Stat cards,
// a TfoKeyValueTable of key fields and the shared raw-JSON viewer.
import { computed, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { ColorKeyValueRow } from "@/platform";
import { TfoButton } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import { useKubernetesStore } from "@/store/kubernetes";
import type { EChartsOption } from "echarts";
import { buildK8sTrendOption } from "../shared/k8sChartOption";
import type { TimeSeriesData } from "@/composables/useKubernetesData";

interface ServiceRowLike {
  name?: string;
  namespace?: string;
  type?: string;
  clusterIP?: string;
  externalIP?: string;
  ports?: string;
  age?: string;
  status?: string;
  [key: string]: unknown;
}

const props = defineProps<{
  service: ServiceRowLike | null;
}>();

const show = defineModel<boolean>("show", { default: false });

// Bridge v-model:show with TfoDetailPanel's layout-store open state so the
// existing services.vue wiring keeps working (mirrors NodeDetailDrawer).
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

const isActive = computed(() => (props.service?.status ?? "") === "Active");

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const s = props.service;
  if (!s) return [];
  const statusColor = isActive.value ? "#22c55e" : "#f59e0b";
  return [
    { key: t('monitoring.kubernetes.shared.colName'), value: s.name ?? "-", icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t('monitoring.kubernetes.shared.colNamespace'), value: s.namespace ?? "-", icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t('monitoring.kubernetes.services.colType'), value: s.type ?? "-", icon: "carbon:network-overlay", iconColor: "#06b6d4" },
    { key: t('monitoring.kubernetes.services.colClusterIP'), value: s.clusterIP ?? "-", icon: "carbon:ibm-cloud-internet-services", iconColor: "#3b82f6", mono: true },
    { key: t('monitoring.kubernetes.services.colExternalIP'), value: s.externalIP ?? "-", icon: "carbon:network-3", iconColor: "#8b5cf6", mono: true },
    { key: t('monitoring.kubernetes.services.colPorts'), value: s.ports ?? "-", icon: "carbon:port-output", iconColor: "#f59e0b", mono: true },
    { key: t('monitoring.kubernetes.shared.colAge'), value: s.age ?? "-", icon: "carbon:time", iconColor: "#94a3b8" },
    { key: t('monitoring.kubernetes.shared.colStatus'), value: s.status ?? "-", icon: "carbon:pulse", iconColor: statusColor, valueColor: statusColor },
  ];
});

// Raw JSON payload for TfoRawJsonSection (widen the row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.service ?? {}) as unknown as Record<string, unknown>,
);

// ── Trends: compact 4-chart 2×2, matched to the selected service by name ─────
const k8sStore = useKubernetesStore();
const {
  networkByNamespace,
  networkRxByNamespace,
  networkTxByNamespace,
  networkByInstance,
} = storeToRefs(k8sStore);
const trendsCollapsed = ref(false);

// Pick the matched series data by name (empty → empty plot, no fabrication).
function pickData(
  all: TimeSeriesData[],
  name: string | undefined,
): [number, number][] {
  const k = (name ?? "").toLowerCase().trim();
  if (!k) return [];
  const hit = all.find((s) => {
    const n = (s.name ?? "").toLowerCase();
    return n === k || n.includes(k) || k.includes(n);
  });
  return hit ? hit.data.map(([x, y]) => [x, y] as [number, number]) : [];
}

// One-line time-series option. No grid/legend/dataZoom — TfoChart injects them.
function buildLineOption(
  name: string,
  color: string,
  data: [number, number][],
  unit: string,
): EChartsOption {
  // Delegates to the shared AGT10013-standard trend builder (line+area, circle
  // symbols, brand colour, area gradient). No tooltip/grid/legend/dataZoom —
  // TfoChart injects them + the unit-based y-axis formatter.
  void unit;
  return buildK8sTrendOption([{ name, data, color }]);
}

const networkInOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.shared.networkIn"),
    "#22c55e",
    pickData(networkRxByNamespace.value, props.service?.namespace),
    " B/s",
  ),
);
const networkOutOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.shared.networkOut"),
    "#f59e0b",
    pickData(networkTxByNamespace.value, props.service?.namespace),
    " B/s",
  ),
);
const namespaceTrafficOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.shared.serviceTraffic"),
    "#6366f1",
    pickData(networkByNamespace.value, props.service?.namespace),
    " B/s",
  ),
);
const instanceTrafficOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.shared.networkTraffic"),
    "#0ea5e9",
    pickData(networkByInstance.value, props.service?.name),
    " B/s",
  ),
);
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.kubernetes.services.detailTitle')"
    icon="carbon:network-3"
  >
    <!-- Stats row -->
    <template
      v-if="service"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:network-overlay"
        accent="info"
        value-color="#06b6d4"
        :label="t('monitoring.kubernetes.services.colType')"
        :value="service.type ?? '-'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:ibm-cloud-internet-services"
        accent="primary"
        value-color="#3b82f6"
        :label="t('monitoring.kubernetes.services.colClusterIP')"
        :value="service.clusterIP ?? '-'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:port-output"
        accent="warning"
        value-color="#f59e0b"
        :label="t('monitoring.kubernetes.services.colPorts')"
        :value="service.ports ?? '-'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:status-resolved"
        :accent="isActive ? 'success' : 'warning'"
        :value-color="isActive ? '#22c55e' : '#f59e0b'"
        :label="t('monitoring.kubernetes.shared.colStatus')"
        :value="service.status ?? '-'"
      />
    </template>

    <!-- Body -->
    <template v-if="service">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :class="isActive ? 'ready' : 'not-ready'"
      >
        <TfoIcon
          :icon="
            isActive ? 'carbon:checkmark-filled' : 'carbon:warning-alt-filled'
          "
        />
        <span>{{ service.status ?? t('monitoring.kubernetes.shared.unknown') }}</span>
      </div>

      <!-- Trends -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.shared.resourceUsageTrends')"
        icon="carbon:chart-line"
        v-model:collapsed="trendsCollapsed"
      >
        <div class="grid grid--2">
          <TfoChartPanel
            widget-id="K8S10308"
            signal="metrics"
            icon="carbon:arrow-down"
            unit="B/s"
            :title="t('monitoring.kubernetes.shared.networkIn')"
            :subtitle="t('monitoring.kubernetes.shared.networkInSubtitle')"
            :description="t('monitoring.kubernetes.shared.networkIn')"
            :option="networkInOption"
            :height="CHART_HEIGHT_MINI"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10309"
            signal="metrics"
            icon="carbon:arrow-up"
            unit="B/s"
            :title="t('monitoring.kubernetes.shared.networkOut')"
            :subtitle="t('monitoring.kubernetes.shared.networkOutSubtitle')"
            :description="t('monitoring.kubernetes.shared.networkOut')"
            :option="networkOutOption"
            :height="CHART_HEIGHT_MINI"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10133"
            signal="metrics"
            icon="carbon:network-overlay"
            unit="B/s"
            :title="t('monitoring.kubernetes.shared.serviceTraffic')"
            :subtitle="t('monitoring.kubernetes.shared.serviceTrafficSubtitle')"
            :description="t('monitoring.kubernetes.shared.serviceTraffic')"
            :option="namespaceTrafficOption"
            :height="CHART_HEIGHT_MINI"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10134"
            signal="metrics"
            icon="carbon:network-3"
            unit="B/s"
            :title="t('monitoring.kubernetes.shared.networkTraffic')"
            :subtitle="t('monitoring.kubernetes.shared.networkTrafficSubtitle')"
            :description="t('monitoring.kubernetes.shared.networkTraffic')"
            :option="instanceTrafficOption"
            :height="CHART_HEIGHT_MINI"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
        </div>
      </TfoSectionCard>

      <!-- Service Information -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.services.serviceInfo')"
        icon="carbon:information"
        :rows="infoRows"
      />

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.services.rawJsonTitle')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <!-- Footer -->
    <template
      v-if="service"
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
  src="@/styles/sfc/views/monitoring/kubernetes/services-components/ServiceDetailDrawer.scss"
></style>
