<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
/**
 * Service Detail Panel - Drawer View
 * Thin shell over the global TfoDetailPanel. Heavy sections (info,
 * performance, insights, dependencies) are split into separate SFCs under
 * ./service-detail/ and loaded via defineAsyncComponent so their chunks
 * download and their data fetches run in PARALLEL instead of blocking the
 * panel's first paint.
 */

import { computed, ref, watch, defineAsyncComponent } from "vue";
import { useI18n } from "vue-i18n";
import type {
  ServiceNode,
  ServiceDependency,
  ServiceDetailedMetrics,
} from "@/api/service-map";
import { serviceMapApi } from "@/api/service-map";
import { config } from "@/config";
import { useLayoutStore } from "@/platform/stores/layout";
import { useAppStore } from "@/store";
import type { EChartsOption } from "echarts";
import { TfoButton, TfoSectionCard } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import {
  serviceStatusStyle,
  formatNumber,
  getUtilColor,
} from "./service-detail/serviceDetailShared";

const ServiceDetailInfo = defineAsyncComponent(
  () => import("./service-detail/ServiceDetailInfo.vue"),
);
const ServiceDetailPerformance = defineAsyncComponent(
  () => import("./service-detail/ServiceDetailPerformance.vue"),
);
const ServiceDetailInsights = defineAsyncComponent(
  () => import("./service-detail/ServiceDetailInsights.vue"),
);
const ServiceDetailDependencies = defineAsyncComponent(
  () => import("./service-detail/ServiceDetailDependencies.vue"),
);
const ServiceMapEventsSection = defineAsyncComponent(
  () => import("./service-detail/ServiceMapEventsSection.vue"),
);
const ServiceMapRawJsonSection = defineAsyncComponent(
  () => import("./service-detail/ServiceMapRawJsonSection.vue"),
);

const props = defineProps<{
  show: boolean;
  service: ServiceNode | null;
  dependencies: ServiceDependency[];
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();

const layoutStore = useLayoutStore();
watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v) emit("update:show", false); });

const serviceStatus = computed(() => serviceStatusStyle(props.service?.status));

// ==================== TREND CHARTS (REAL per-service time-series) ====================
// NO fabrication. The 4 RED/success trends come from the REAL per-service
// metrics endpoint (serviceMapApi.getServiceMetrics → timeSeries
// {latency, requestRate, errorRate}), fetched whenever the panel opens or the
// selected service / global time range changes. When the service has no
// collected series the charts render EMPTY — never a synthesized curve.
const appStore = useAppStore();
const collapsedTrends = ref(false);

const EMPTY_TS: ServiceDetailedMetrics["timeSeries"] = {
  latency: [],
  requestRate: [],
  errorRate: [],
};
const metricsLoading = ref(false);
const timeSeries = ref<ServiceDetailedMetrics["timeSeries"]>({ ...EMPTY_TS });

async function fetchMetrics(service: ServiceNode) {
  metricsLoading.value = true;
  try {
    // The backend route services/:id/metrics treats the path param as the SERVICE
    // NAME (GetServiceTraceMetricsQuery filters trace data by service_name), so pass
    // service.name — passing service.id matched no traces and left SVM10901-04 empty
    // even though the stat cards (from the service RED summary) had values.
    const result = await serviceMapApi.getServiceMetrics(
      service.name || service.id,
    );
    timeSeries.value = result?.timeSeries ?? { ...EMPTY_TS };
  } catch {
    timeSeries.value = { ...EMPTY_TS };
  } finally {
    metricsLoading.value = false;
  }
}

watch(
  [
    () => props.show,
    () => props.service?.id,
    () => appStore.globalTimeRange.start,
    () => appStore.globalTimeRange.end,
  ],
  ([visible]) => {
    if (config.useMock) return;
    if (visible && props.service) fetchMetrics(props.service);
    else if (!visible) timeSeries.value = { ...EMPTY_TS };
  },
  { immediate: true },
);

// Build line options from the REAL series only. Do NOT set grid/legend/dataZoom —
// TfoChartPanel injects the standard TFO bottom stack (K8S10201 pattern).
type Line = { name: string; color: string; data: [number, number][] };
function buildLineOption(series: Line[], unit = ""): EChartsOption {
  return {
    backgroundColor: "transparent",
    tooltip: {
      trigger: "axis",
      valueFormatter: (v) => (typeof v === "number" ? `${v.toFixed(2)}${unit}` : `${v}`),
    },
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    series: series.map((s) => ({
      name: s.name,
      type: "line",
      smooth: true,
      showSymbol: false,
      connectNulls: true,
      data: s.data,
      color: s.color,
      lineStyle: { width: 2 },
      areaStyle: { opacity: 0.08 },
    })),
  };
}

const errorRateOption = computed<EChartsOption>(() =>
  buildLineOption(
    [{ name: t("monitoring.serviceMap.chart.errorRateTitle"), color: "#ef476f", data: timeSeries.value.errorRate }],
    "%",
  ),
);
const latencyOption = computed<EChartsOption>(() =>
  buildLineOption(
    [{ name: t("monitoring.serviceMap.detail.avgLatency"), color: "#3b82f6", data: timeSeries.value.latency }],
    "ms",
  ),
);
const throughputOption = computed<EChartsOption>(() =>
  buildLineOption(
    [{ name: t("monitoring.serviceMap.chart.throughputTitle"), color: "#06d6a0", data: timeSeries.value.requestRate }],
    "/min",
  ),
);
// Success rate is honestly DERIVED from the REAL error-rate series (100 − error%),
// not fabricated — empty error series → empty success series.
const successRateOption = computed<EChartsOption>(() =>
  buildLineOption(
    [
      {
        name: t("monitoring.serviceMap.detail.successRate"),
        color: "#22c55e",
        data: timeSeries.value.errorRate.map(
          ([ts, v]) => [ts, Math.max(0, 100 - v)] as [number, number],
        ),
      },
    ],
    "%",
  ),
);
</script>

<template>
  <!-- v-if="show": unmount when closed (AgentDetailsPanel pattern). This panel
       and DependencyDetailPanel share ONE global layoutStore.detailPanelOpen
       state while each renders its own Teleport'd drawer — without the v-if
       BOTH drawers stack when either opens and the empty one covers the other. -->
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.serviceMap.detail.title')"
    :subtitle="service ? `${service.type} · ${service.namespace}` : undefined"
    icon="carbon:flow-connection"
  >
    <!-- Second header line: service name as a code-style chip -->
    <template
      v-if="service"
      #title-extra
    >
      {{ service.name }}
    </template>

    <template #foot>
      <div
        v-if="service"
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

    <!-- KPI strip (TfoDetailPanel #stats slot — AgentDetailsPanel standard) -->
    <template
      v-if="service"
      #stats
    >
      <!-- Stats Grid — platform .grid--stats (4-col). The class name matters:
           .detail-panel__stats collapses its 2-col shell to full width only
           when the child is .grid--stats, otherwise the cards squeeze into the
           left half. -->
      <div class="grid--stats">
        <!-- Row 1 -->
        <TfoStatCard
          size="small"
          icon="carbon:status-change"
          :value-color="serviceStatus.color"
          :label="t('monitoring.serviceMap.detail.status')"
          :value="service.status.toUpperCase()"
        />
        <TfoStatCard
          size="small"
          icon="carbon:error-filled"
          :value-color="service.metrics.errorRate > 5 ? '#ef4444' : '#22c55e'"
          :label="t('monitoring.serviceMap.detail.errorRate')"
          :value="`${service.metrics.errorRate}%`"
        />
        <TfoStatCard
          size="small"
          icon="carbon:time"
          color="primary"
          value-color="#3b82f6"
          :label="t('monitoring.serviceMap.detail.avgLatency')"
          :value="`${service.metrics.avgLatency}ms`"
        />
        <TfoStatCard
          size="small"
          icon="carbon:meter-alt"
          color="success"
          value-color="#22c55e"
          :label="t('monitoring.serviceMap.detail.availability')"
          :value="`${service.metrics.availability}%`"
        />

        <!-- Row 2 -->
        <TfoStatCard
          size="small"
          icon="carbon:chart-line"
          color="info"
          value-color="#06b6d4"
          :label="t('monitoring.serviceMap.detail.requestRate')"
          :value="`${formatNumber(service.metrics.requestRate)}/min`"
        />
        <TfoStatCard
          size="small"
          icon="carbon:checkmark-outline"
          :value-color="service.metrics.successRate >= 99 ? '#22c55e' : '#f59e0b'"
          :label="t('monitoring.serviceMap.detail.successRate')"
          :value="`${service.metrics.successRate}%`"
        />
        <TfoStatCard
          size="small"
          icon="carbon:data-vis-4"
          color="warning"
          value-color="#f59e0b"
          :label="t('monitoring.serviceMap.detail.p99Latency')"
          :value="`${service.metrics.p99Latency}ms`"
        />
        <TfoStatCard
          size="small"
          icon="carbon:dashboard"
          :value-color="getUtilColor(service.metrics.saturation)"
          :label="t('monitoring.serviceMap.detail.saturation')"
          :value="`${service.metrics.saturation}%`"
        />
      </div>
    </template>

    <!-- Body sections -->
    <template v-if="service">
      <div class="detail-content">
        <!-- Status Banner + Service Information (async chunk) -->
        <ServiceDetailInfo :service="service" />

        <!-- Performance Metrics + Trends (async chunk) -->
        <ServiceDetailPerformance :service="service" />

        <!-- RED + success time-series trends — 4 TfoMiniGraph (2×2) -->
        <TfoSectionCard
          :title="t('monitoring.serviceMap.detail.trends')"
          icon="carbon:chart-line"
          v-model:collapsed="collapsedTrends"
        >
          <div class="grid grid--2">
            <TfoChartPanel
              widget-id="SVM10901"
              signal="metrics"
              :title="t('monitoring.serviceMap.chart.errorRateTitle')"
              :subtitle="t('monitoring.serviceMap.chart.errorRateTitleSubtitle')"
              :description="t('monitoring.serviceMap.chart.errorRateTitle')"
              icon="chart-line"
              unit="%"
              :height="CHART_HEIGHT_MINI"
              :option="errorRateOption"
              :loading="metricsLoading"
              show-query-bar
              :query-collapsed="true"
            />
            <TfoChartPanel
              widget-id="SVM10902"
              signal="metrics"
              :title="t('monitoring.serviceMap.chart.latencyTitle')"
              :subtitle="t('monitoring.serviceMap.chart.latencyTitleSubtitle')"
              :description="t('monitoring.serviceMap.chart.latencyTitle')"
              icon="chart-line"
              unit="ms"
              :height="CHART_HEIGHT_MINI"
              :option="latencyOption"
              :loading="metricsLoading"
              show-query-bar
              :query-collapsed="true"
            />
            <TfoChartPanel
              widget-id="SVM10903"
              signal="metrics"
              :title="t('monitoring.serviceMap.chart.throughputTitle')"
              :subtitle="t('monitoring.serviceMap.chart.throughputTitleSubtitle')"
              :description="t('monitoring.serviceMap.chart.throughputTitle')"
              icon="chart-line"
              unit="/min"
              :height="CHART_HEIGHT_MINI"
              :option="throughputOption"
              :loading="metricsLoading"
              show-query-bar
              :query-collapsed="true"
            />
            <TfoChartPanel
              widget-id="SVM10904"
              signal="metrics"
              :title="t('monitoring.serviceMap.detail.successRate')"
              :subtitle="t('monitoring.serviceMap.detail.successRateSubtitle')"
              :description="t('monitoring.serviceMap.detail.successRate')"
              icon="chart-line"
              unit="%"
              :height="CHART_HEIGHT_MINI"
              :option="successRateOption"
              :loading="metricsLoading"
              show-query-bar
              :query-collapsed="true"
            />
          </div>
        </TfoSectionCard>

        <!-- Resource Utilization + Top Endpoints (async chunk, owns its fetch) -->
        <ServiceDetailInsights :service="service" />

        <!-- Tags + Dependencies + Repository (async chunk) -->
        <ServiceDetailDependencies
          :service="service"
          :dependencies="dependencies"
        />

        <!-- Event History — real events via useResourceEvents, keyed by name -->
        <div class="detail-section">
          <ServiceMapEventsSection
            :name="service.name"
            :source="service.name"
          />
        </div>

        <!-- View Raw JSON — full raw service object -->
        <div class="detail-section">
          <ServiceMapRawJsonSection :data="service" />
        </div>
      </div>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/service-map/components/ServiceDetailPanel.scss"></style>
