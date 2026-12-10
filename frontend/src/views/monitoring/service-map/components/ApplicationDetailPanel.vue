<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
/**
 * ApplicationDetailPanel — Service Map → Applications → row detail drawer.
 * TFO Right Panel standard: TfoDetailPanel shell + name chip (#title-extra),
 * status banner, #stats KPI strip, and TfoKeyValueColor info sections
 * (Basic / Resources / Reliability). RED metrics (rate/errors/latency) are null
 * in Phase 1 → rendered as "—" (NO fabrication — unlike synthetic trend seeding).
 */
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import {
  TfoButton,
  TfoDetailPanel,
  TfoIcon,
  TfoStatCard,
  TfoKeyValueColor,
  TfoSectionCard,
  type ColorKeyValueRow,
} from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import ServiceMapEventsSection from "./service-detail/ServiceMapEventsSection.vue";
import ServiceMapRawJsonSection from "./service-detail/ServiceMapRawJsonSection.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { useAppStore } from "@/store";
import { formatBytes } from "@/utils/format";
import {
  serviceMapApi,
  type ApplicationRow,
  type ApplicationTrends,
} from "@/api/service-map";

const props = defineProps<{
  show: boolean;
  application: ApplicationRow | null;
}>();

const emit = defineEmits<{ "update:show": [value: boolean] }>();

const { t } = useI18n();

const layoutStore = useLayoutStore();
watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v) emit("update:show", false); });

const EM_DASH = "—";
function dash(value: number | null | undefined, fmt: (n: number) => string): string {
  return value === null || value === undefined ? EM_DASH : fmt(value);
}
function fmtCpu(milli: number): string {
  return milli < 1000 ? `${Math.round(milli)} mC` : `${(milli / 1000).toFixed(2)} cores`;
}
function fmtMi(mi: number): string {
  return formatBytes(mi * 1024 * 1024);
}
function fmtRate(bytesPerSec: number): string {
  return `${formatBytes(bytesPerSec)}/s`;
}

const HEALTH_COLOR: Record<string, string> = {
  healthy: "#22c55e",
  degraded: "#f59e0b",
  unhealthy: "#ef4444",
  unknown: "#94a3b8",
};
const isHealthy = computed(() => props.application?.status === "healthy");
const healthColor = computed(() => HEALTH_COLOR[props.application?.status ?? "unknown"]);

function typeLabel(type: string): string {
  const key = `monitoring.serviceMap.appType.${type}`;
  const translated = t(key);
  return translated === key ? type : translated;
}
function statusLabel(status: ApplicationRow["status"]): string {
  return t(`monitoring.serviceMap.status.${status}`);
}

const basicRows = computed<ColorKeyValueRow[]>(() => {
  const a = props.application;
  if (!a) return [];
  return [
    { key: t("monitoring.serviceMap.app.col.application"), value: a.name, icon: "carbon:application", iconColor: "#6366f1", mono: true },
    { key: t("monitoring.serviceMap.namespaceLabel"), value: a.namespace || EM_DASH, icon: "carbon:namespace", iconColor: "#14b8a6" },
    { key: t("monitoring.serviceMap.app.col.type"), value: typeLabel(a.type), icon: "carbon:cube", iconColor: "#0ea5e9" },
    { key: t("monitoring.serviceMap.app.col.status"), value: statusLabel(a.status), icon: "carbon:pulse", iconColor: healthColor.value, valueColor: healthColor.value },
  ];
});

const resourceRows = computed<ColorKeyValueRow[]>(() => {
  const a = props.application;
  if (!a) return [];
  return [
    { key: t("monitoring.serviceMap.app.detail.cpuUsage"), value: dash(a.cpu?.usageMilli, fmtCpu), icon: "carbon:chip", iconColor: "#6366f1", mono: true },
    { key: t("monitoring.serviceMap.app.detail.cpuRequest"), value: dash(a.cpu?.requestMilli, fmtCpu), icon: "carbon:chip", iconColor: "#818cf8", mono: true },
    { key: t("monitoring.serviceMap.app.detail.cpuLimit"), value: dash(a.cpu?.limitMilli, fmtCpu), icon: "carbon:chip", iconColor: "#a5b4fc", mono: true },
    { key: t("monitoring.serviceMap.app.detail.memUsage"), value: dash(a.memory?.usageMi, fmtMi), icon: "carbon:memory", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.serviceMap.app.detail.memRequest"), value: dash(a.memory?.requestMi, fmtMi), icon: "carbon:memory", iconColor: "#a78bfa", mono: true },
    { key: t("monitoring.serviceMap.app.detail.memLimit"), value: dash(a.memory?.limitMi, fmtMi), icon: "carbon:memory", iconColor: "#c4b5fd", mono: true },
    { key: t("monitoring.serviceMap.app.detail.disk"), value: dash(a.disk?.usedMi, fmtMi), icon: "carbon:data-base", iconColor: "#f59e0b", mono: true },
    { key: t("monitoring.serviceMap.app.detail.network"), value: dash(a.network?.ioBytesPerSec, fmtRate), icon: "carbon:network-3", iconColor: "#0ea5e9", mono: true },
  ];
});

const reliabilityRows = computed<ColorKeyValueRow[]>(() => {
  const a = props.application;
  if (!a) return [];
  const ready = a.instances?.ready ?? 0;
  const total = a.instances?.total ?? 0;
  return [
    { key: t("monitoring.serviceMap.app.col.instances"), value: `${ready}/${total}`, icon: "carbon:container-software", iconColor: ready < total ? "#f59e0b" : "#22c55e", valueColor: ready < total ? "#f59e0b" : "#22c55e" },
    { key: t("monitoring.serviceMap.app.col.restarts"), value: `${a.restarts ?? 0}`, icon: "carbon:restart", iconColor: (a.restarts ?? 0) > 0 ? "#ef4444" : "#94a3b8", valueColor: (a.restarts ?? 0) > 0 ? "#ef4444" : undefined },
    { key: t("monitoring.serviceMap.app.col.upstreams"), value: dash(a.upstreams, (n) => `${n}`), icon: "carbon:connect", iconColor: "#8b5cf6" },
    { key: t("monitoring.serviceMap.app.col.errors"), value: dash(a.errorRate, (n) => `${n}`), icon: "carbon:error", iconColor: "#f43f5e" },
    { key: t("monitoring.serviceMap.app.col.latency"), value: dash(a.latencyP99, (n) => `${n} ms`), icon: "carbon:time", iconColor: "#f59e0b" },
    { key: t("monitoring.serviceMap.app.col.requestRate"), value: dash(a.requestRate, (n) => `${n}/s`), icon: "carbon:chart-line", iconColor: "#06b6d4" },
  ];
});

// ==================== RESOURCE TRENDS ====================
// REAL data only — fetched from the backend trends endpoint. When a series is
// empty the chart renders the standard empty plot (NO fabrication — we do NOT
// synthesize points like ServiceDetailPanel's generateChartSeries).
const appStore = useAppStore();
const collapsedTrends = ref(false);
const trendsLoading = ref(false);
const trends = ref<ApplicationTrends>({ cpu: [], memory: [], disk: [], network: [] });

async function loadTrends(app: ApplicationRow): Promise<void> {
  trendsLoading.value = true;
  try {
    const from = new Date(appStore.globalTimeRange.start).toISOString();
    const to = new Date(appStore.globalTimeRange.end).toISOString();
    trends.value = await serviceMapApi.getApplicationTrends(
      app.name,
      app.namespace,
      from,
      to,
    );
  } catch {
    trends.value = { cpu: [], memory: [], disk: [], network: [] };
  } finally {
    trendsLoading.value = false;
  }
}

watch(
  () => props.application,
  (app) => {
    if (app) {
      loadTrends(app);
    } else {
      trends.value = { cpu: [], memory: [], disk: [], network: [] };
    }
  },
  { immediate: true },
);

// Build a single-line time-series option. Do NOT set grid/legend/dataZoom —
// TfoChart injects the standard TFO bottom stack (K8S10201 pattern).
function buildLineOption(name: string, color: string, data: [number, number][], unit: string): EChartsOption {
  return {
    backgroundColor: "transparent",
    tooltip: {
      trigger: "axis",
      valueFormatter: (v) => (typeof v === "number" ? `${v.toFixed(2)}${unit}` : `${v}`),
    },
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    series: [
      {
        name,
        type: "line",
        smooth: true,
        showSymbol: false,
        connectNulls: true,
        data,
        color,
        lineStyle: { width: 2 },
        areaStyle: { opacity: 0.08 },
      },
    ],
  };
}

const cpuTrendOption = computed<EChartsOption>(() =>
  buildLineOption(t("monitoring.serviceMap.app.detail.cpuUsage"), "#6366f1", trends.value.cpu, " mC"),
);
const memoryTrendOption = computed<EChartsOption>(() =>
  buildLineOption(t("monitoring.serviceMap.app.detail.memUsage"), "#8b5cf6", trends.value.memory, " MiB"),
);
const diskTrendOption = computed<EChartsOption>(() =>
  buildLineOption(t("monitoring.serviceMap.app.detail.disk"), "#f59e0b", trends.value.disk, " MiB"),
);
const networkTrendOption = computed<EChartsOption>(() =>
  buildLineOption(t("monitoring.serviceMap.app.detail.network"), "#0ea5e9", trends.value.network, " B/s"),
);
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.serviceMap.app.detail.title')"
    :subtitle="application ? `${typeLabel(application.type)}${application.namespace ? ' · ' + application.namespace : ''}` : undefined"
    icon="carbon:application"
  >
    <template
      v-if="application"
      #title-extra
    >
      {{ application.name }}
    </template>

    <template
      v-if="application"
      #stats
    >
      <div class="grid--stats">
      <TfoStatCard
        size="small"
        icon="carbon:pulse"
        :value-color="healthColor"
        :label="t('monitoring.serviceMap.app.col.status')"
        :value="statusLabel(application.status)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:container-software"
        value-color="#3b82f6"
        :label="t('monitoring.serviceMap.app.col.instances')"
        :value="`${application.instances?.ready ?? 0}/${application.instances?.total ?? 0}`"
      />
      <TfoStatCard
        size="small"
        icon="carbon:restart"
        :value-color="(application.restarts ?? 0) > 0 ? '#ef4444' : '#22c55e'"
        :label="t('monitoring.serviceMap.app.col.restarts')"
        :value="`${application.restarts ?? 0}`"
      />
      <TfoStatCard
        size="small"
        icon="carbon:cube"
        value-color="#0ea5e9"
        :label="t('monitoring.serviceMap.app.col.type')"
        :value="typeLabel(application.type)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:chip"
        value-color="#6366f1"
        :label="t('monitoring.serviceMap.app.detail.cpuUsage')"
        :value="dash(application.cpu?.usageMilli, fmtCpu)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:memory"
        value-color="#8b5cf6"
        :label="t('monitoring.serviceMap.app.detail.memUsage')"
        :value="dash(application.memory?.usageMi, fmtMi)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:data-base"
        value-color="#f59e0b"
        :label="t('monitoring.serviceMap.app.detail.disk')"
        :value="dash(application.disk?.usedMi, fmtMi)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:network-3"
        value-color="#0ea5e9"
        :label="t('monitoring.serviceMap.app.detail.network')"
        :value="dash(application.network?.ioBytesPerSec, fmtRate)"
      />
      </div>
    </template>

    <template #foot>
      <div
        v-if="application"
        class="drawer-footer"
      >
        <TfoButton
          variant="ghost"
          size="sm"
          @click="layoutStore.toggleDetailPanel(false)"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:close" />
          </template>
          {{ t('common.close') }}
        </TfoButton>
      </div>
    </template>

    <template v-if="application">
      <div
        class="status-banner"
        :class="{ active: isHealthy }"
      >
        <TfoIcon :icon="isHealthy ? 'carbon:checkmark-filled' : 'carbon:warning-alt-filled'" />
        <span><strong>{{ statusLabel(application.status) }}</strong> - {{ application.name }}</span>
      </div>

      <TfoSectionCard
        :title="t('monitoring.serviceMap.app.detail.trends')"
        icon="carbon:chart-line"
        v-model:collapsed="collapsedTrends"
      >
        <div class="grid grid--2">
          <TfoChartPanel
            widget-id="SVM10911"
            signal="metrics"
            icon="chart-line"
            unit="mC"
            :title="t('monitoring.serviceMap.app.detail.cpuUsage')"
            :subtitle="t('monitoring.serviceMap.app.detail.cpuUsageSubtitle')"
            :description="t('monitoring.serviceMap.app.detail.trend.cpuDesc')"
            :height="CHART_HEIGHT_MINI"
            :option="cpuTrendOption"
            :loading="trendsLoading"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="SVM10912"
            signal="metrics"
            icon="chart-line"
            unit="MiB"
            :title="t('monitoring.serviceMap.app.detail.memUsage')"
            :subtitle="t('monitoring.serviceMap.app.detail.memUsageSubtitle')"
            :description="t('monitoring.serviceMap.app.detail.trend.memDesc')"
            :height="CHART_HEIGHT_MINI"
            :option="memoryTrendOption"
            :loading="trendsLoading"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="SVM10913"
            signal="metrics"
            icon="chart-line"
            unit="MiB"
            :title="t('monitoring.serviceMap.app.detail.disk')"
            :subtitle="t('monitoring.serviceMap.app.detail.diskSubtitle')"
            :description="t('monitoring.serviceMap.app.detail.trend.diskDesc')"
            :height="CHART_HEIGHT_MINI"
            :option="diskTrendOption"
            :loading="trendsLoading"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="SVM10914"
            signal="metrics"
            icon="chart-line"
            unit="B/s"
            :title="t('monitoring.serviceMap.app.detail.network')"
            :subtitle="t('monitoring.serviceMap.app.detail.networkSubtitle')"
            :description="t('monitoring.serviceMap.app.detail.trend.networkDesc')"
            :height="CHART_HEIGHT_MINI"
            :option="networkTrendOption"
            :loading="trendsLoading"
            show-query-bar
            :query-collapsed="true"
          />
        </div>
      </TfoSectionCard>

      <TfoKeyValueColor
        :title="t('monitoring.serviceMap.app.detail.basicInfo')"
        icon="carbon:information"
        :rows="basicRows"
      />

      <TfoKeyValueColor
        :title="t('monitoring.serviceMap.app.detail.resources')"
        icon="carbon:meter"
        :rows="resourceRows"
      />

      <TfoKeyValueColor
        :title="t('monitoring.serviceMap.app.detail.reliability')"
        icon="carbon:activity"
        :rows="reliabilityRows"
      />

      <!-- Event History — real events via useResourceEvents, keyed by name -->
      <ServiceMapEventsSection
        :name="application.name"
        :source="application.name"
      />

      <!-- View Raw JSON — full raw application object -->
      <ServiceMapRawJsonSection :data="application" />
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/service-map/components/ApplicationDetailPanel.scss"></style>
