<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// IngressDetailDrawer — right-side detail panel built on the shared
// TfoDetailPanel shell (same design scheme as the Agent Monitoring detail
// panel: .detail-panel > head / stats / body / foot). Stat cards summarise the
// ingress row, a TfoKeyValueColor lists the key fields, and the shared
// TfoRawJsonSection renders the raw ingress object.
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
import { useAppStore } from "@/store/app";
import type { EChartsOption } from "echarts";
import { buildK8sTrendOption } from "../shared/k8sChartOption";
import type { TimeSeriesData } from "@/composables/useKubernetesData";

interface IngressRow {
  key: string;
  name: string;
  namespace: string;
  loadBalancers: string;
  rules: string;
  age: string;
}

const props = defineProps<{
  ingress: IngressRow | null;
}>();

const show = defineModel<boolean>("show", { default: false });

// Bridge v-model:show with TfoDetailPanel's layout-store open state so the
// existing ingress.vue wiring keeps working (mirror NodeDetailDrawer).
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

// ── Derived counts (row values are pre-formatted comma-joined strings) ────────

function countParts(value: string): number {
  if (!value || value === "-") return 0;
  return value.split(",").map((s) => s.trim()).filter(Boolean).length;
}

const rulesCount = computed(() => countParts(props.ingress?.rules ?? ""));
const lbCount = computed(() => countParts(props.ingress?.loadBalancers ?? ""));

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const i = props.ingress;
  if (!i) return [];
  return [
    { key: t('monitoring.kubernetes.shared.colName'), value: i.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t('monitoring.kubernetes.shared.colNamespace'), value: i.namespace, icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t('monitoring.kubernetes.ingress.colLB'), value: i.loadBalancers, icon: "carbon:load-balancer-global", iconColor: "#22c55e", mono: true },
    { key: t('monitoring.kubernetes.ingress.colRules'), value: i.rules, icon: "carbon:rule", iconColor: "#6366f1" },
    { key: t('monitoring.kubernetes.shared.colAge'), value: i.age, icon: "carbon:time", iconColor: "#f59e0b", mono: true },
  ];
});

// Raw JSON payload for TfoRawJsonSection (widen the row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.ingress ?? {}) as unknown as Record<string, unknown>,
);

// ── Trends: selected ingress request/traffic over time ──────────────────────
const k8sStore = useKubernetesStore();
const appStore = useAppStore();
const { networkByInstance } = storeToRefs(k8sStore);
const trendsCollapsed = ref(false);

function pickSeries(all: TimeSeriesData[], needles: string[]): TimeSeriesData[] {
  const lower = needles.filter(Boolean).map((n) => n.toLowerCase());
  if (!lower.length) return [];
  return all.filter((s) =>
    lower.some((n) => (s.name ?? "").toLowerCase().includes(n)),
  );
}

function zeroTrend(name: string): TimeSeriesData {
  const { start, end } = appStore.globalTimeRange;
  return { name, data: [[start, 0], [end, 0]] };
}

function toLineOption(series: TimeSeriesData[]): EChartsOption {
  // AGT10013-standard trend builder — no tooltip/grid/legend/dataZoom overrides.
  return buildK8sTrendOption(
    series.map((s) => ({
      name: s.name ?? "",
      data: s.data as [number, number][],
      color: s.color,
    })),
  );
}

const trafficTrendOption = computed<EChartsOption>(() => {
  const m = pickSeries(networkByInstance.value, [
    props.ingress?.name ?? "",
    props.ingress?.namespace ?? "",
  ]);
  return toLineOption(
    m.length
      ? m
      : [zeroTrend(t("monitoring.kubernetes.shared.requestTraffic"))],
  );
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.kubernetes.ingress.detailTitle')"
    icon="carbon:traffic-flow"
  >
    <!-- Stats row -->
    <template
      v-if="ingress"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:box"
        accent="info"
        value-color="#06b6d4"
        :label="t('monitoring.kubernetes.shared.colNamespace')"
        :value="ingress.namespace || '-'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:rule"
        accent="primary"
        value-color="#3b82f6"
        :label="t('monitoring.kubernetes.ingress.colRules')"
        :value="rulesCount"
      />
      <TfoStatCard
        size="small"
        icon="carbon:load-balancer-global"
        accent="success"
        value-color="#22c55e"
        :label="t('monitoring.kubernetes.ingress.colLB')"
        :value="lbCount"
      />
      <TfoStatCard
        size="small"
        icon="carbon:time"
        accent="warning"
        value-color="#f59e0b"
        :label="t('monitoring.kubernetes.shared.colAge')"
        :value="ingress.age || '-'"
      />
    </template>

    <!-- Body -->
    <template v-if="ingress">
      <!-- Status Banner -->
      <div class="status-banner ready">
        <TfoIcon icon="carbon:traffic-flow" />
        <span>{{ ingress.name }}</span>
      </div>

      <!-- Trends -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.shared.resourceUsageTrends')"
        icon="carbon:chart-line"
        v-model:collapsed="trendsCollapsed"
      >
        <TfoChartPanel
          widget-id="K8S10120"
          signal="metrics"
          unit="req/s"
          :title="t('monitoring.kubernetes.shared.requestTraffic')"
          :subtitle="t('monitoring.kubernetes.shared.requestTrafficSubtitle')"
          :description="t('monitoring.kubernetes.shared.requestTraffic')"
          icon="carbon:chart-line"
          :option="trafficTrendOption"
          :height="CHART_HEIGHT_MINI"
          :loading="false"
          show-query-bar
            :query-collapsed="true"
        />
      </TfoSectionCard>

      <!-- Basic Information -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.shared.basicInformation')"
        icon="carbon:information"
        :rows="infoRows"
      />

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.ingress.rawJsonTitle')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <!-- Footer -->
    <template
      v-if="ingress"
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
  src="@/styles/sfc/views/monitoring/kubernetes/ingress-components/IngressDetailDrawer.scss"
></style>
