<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// ServiceMapDetailDrawer — right-side drawer for a clicked service node.
// Brought up to the full Service-Map "Map" tab detail standard (mirrors
// components/ServiceDetailPanel.vue): an 8-card stat strip (#stats slot),
// TfoKeyValueColor identity/metric tables, a grouped TfoSectionCard of RED
// trend mini-charts (real timeSeries), the shared Events section and the
// standard TfoRawJsonSection. Uses the shared TfoDetailPanel (layout-store
// driven, same as the K8s topology drawer).
import { computed, defineAsyncComponent } from "vue";
import { useI18n } from "vue-i18n";
import { NSpin } from "naive-ui";
import type { EChartsOption } from "echarts";
import {
  TfoDetailPanel,
  TfoKeyValueColor,
  TfoBadge,
  TfoButton,
  TfoIcon,
  TfoSectionCard,
  TfoStatCard,
  TfoChartPanel,
  TfoRawJsonSection,
  type ColorKeyValueRow,
} from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import type { ServiceNode, ServiceDetailedMetrics } from "@/api/service-map";
import {
  serviceStatusStyle,
  formatNumber,
  getUtilColor,
} from "../components/service-detail/serviceDetailShared";

// Shared Events section (owns its own useResourceEvents fetch) — reused verbatim
// from the Map-tab detail panel so both surfaces stream the same event history.
const ServiceMapEventsSection = defineAsyncComponent(
  () => import("../components/service-detail/ServiceMapEventsSection.vue"),
);

const props = defineProps<{
  service: ServiceNode | null;
  metrics: ServiceDetailedMetrics | null;
  loading: boolean;
  upstream: ServiceNode[];
  downstream: ServiceNode[];
}>();

const { t } = useI18n();
const layoutStore = useLayoutStore();

const HEALTH_COLOR: Record<string, string> = {
  healthy: "#22c55e",
  degraded: "#f59e0b",
  unhealthy: "#ef4444",
  unknown: "#94a3b8",
};

const EM_DASH = "—";

// Trace-derived RED value formatter: "—" when genuinely absent (null/undefined,
// or 0 on an unknown-status service with no observed trace metrics).
function fmtOrDash(
  value: number | null | undefined,
  format: (n: number) => string,
  absentWhenZero = false,
): string {
  if (value === null || value === undefined) return EM_DASH;
  if (value === 0 && absentWhenZero) return EM_DASH;
  return format(value);
}

const title = computed(() =>
  props.service
    ? props.service.displayName || props.service.name
    : t("monitoring.serviceMap.dg.drawerTitle"),
);

const serviceStatus = computed(() => serviceStatusStyle(props.service?.status));

// Raw JSON payload for TfoRawJsonSection (widen the typed node to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.service ?? {}) as unknown as Record<string, unknown>,
);

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const s = props.service;
  if (!s) return [];
  return [
    { key: t("monitoring.serviceMap.info.name"), value: s.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.serviceMap.info.type"), value: s.type, icon: "carbon:category", iconColor: "#6366f1" },
    { key: t("monitoring.serviceMap.info.status"), value: s.status, icon: "carbon:pulse", iconColor: HEALTH_COLOR[s.status], valueColor: HEALTH_COLOR[s.status] },
    { key: t("monitoring.serviceMap.info.namespace"), value: s.namespace, icon: "carbon:namespace", iconColor: "#14b8a6" },
    { key: t("monitoring.serviceMap.info.environment"), value: s.environment, icon: "carbon:deployment-pattern", iconColor: "#8b5cf6" },
    { key: t("monitoring.serviceMap.info.instances"), value: String(s.instances), icon: "carbon:container-software", iconColor: "#22c55e" },
  ];
});

const utilizationRows = computed<ColorKeyValueRow[]>(() => {
  const s = props.service;
  const ru = props.metrics?.resourceUtilization;
  if (!s) return [];
  const absent = s.status === "unknown";
  const rows: ColorKeyValueRow[] = [
    { key: t("monitoring.serviceMap.detail.requestRate"), value: fmtOrDash(s.metrics.requestRate, (v) => `${v}/min`, absent), icon: "carbon:meter", iconColor: "#0ea5e9" },
    { key: t("monitoring.serviceMap.detail.successRate"), value: fmtOrDash(s.metrics.successRate, (v) => `${v}%`, absent), icon: "carbon:checkmark-outline", iconColor: "#22c55e", valueColor: "#22c55e" },
    // Saturation is always backend-0 (not trace-derived) → always "—".
    { key: t("monitoring.serviceMap.detail.saturation"), value: EM_DASH, icon: "carbon:chart-line", iconColor: "#f59e0b" },
  ];
  if (ru) {
    rows.push(
      { key: t("monitoring.serviceMap.insights.cpu"), value: `${ru.cpuUsage}%`, icon: "carbon:chip", iconColor: "#6366f1" },
      { key: t("monitoring.serviceMap.insights.memory"), value: `${ru.memoryUsage}%`, icon: "carbon:chip", iconColor: "#8b5cf6" },
    );
  }
  return rows;
});

const errorRows = computed<ColorKeyValueRow[]>(() => {
  const s = props.service;
  if (!s) return [];
  const absent = s.status === "unknown";
  const hasErrorRate = s.metrics.errorRate != null && !(s.metrics.errorRate === 0 && absent);
  const errColor = hasErrorRate
    ? s.metrics.errorRate > 5 ? "#ef4444" : s.metrics.errorRate > 1 ? "#f59e0b" : "#22c55e"
    : undefined;
  return [
    { key: t("monitoring.serviceMap.detail.errorRate"), value: fmtOrDash(s.metrics.errorRate, (v) => `${v}%`, absent), icon: "carbon:error-outline", iconColor: errColor ?? "#94a3b8", valueColor: errColor },
    { key: t("monitoring.serviceMap.detail.avgLatency"), value: fmtOrDash(s.metrics.avgLatency, (v) => `${v} ms`, absent), icon: "carbon:time", iconColor: "#0ea5e9" },
    { key: t("monitoring.serviceMap.detail.p99Latency"), value: fmtOrDash(s.metrics.p99Latency, (v) => `${v} ms`, absent), icon: "carbon:time", iconColor: "#f59e0b" },
    { key: t("monitoring.serviceMap.detail.availability"), value: fmtOrDash(s.metrics.availability, (v) => `${v}%`, absent), icon: "carbon:cloud-satellite", iconColor: "#22c55e" },
  ];
});

const endpointRows = computed<ColorKeyValueRow[]>(() =>
  (props.metrics?.topEndpoints ?? []).slice(0, 8).map((e) => ({
    key: `${e.method} ${e.path}`,
    value: `${e.requestRate}/min · ${e.errorRate}% · ${e.p99Latency}ms`,
    icon: "carbon:api",
    iconColor: e.errorRate > 5 ? "#ef4444" : e.errorRate > 1 ? "#f59e0b" : "#22c55e",
    mono: true,
  })),
);

const upstreamRows = computed<ColorKeyValueRow[]>(() =>
  props.upstream.map((s) => ({
    key: s.displayName || s.name,
    value: s.status,
    icon: "carbon:arrow-up",
    iconColor: "#6366f1",
    valueColor: HEALTH_COLOR[s.status],
  })),
);

const downstreamRows = computed<ColorKeyValueRow[]>(() =>
  props.downstream.map((s) => ({
    key: s.displayName || s.name,
    value: s.status,
    icon: "carbon:arrow-down",
    iconColor: "#14b8a6",
    valueColor: HEALTH_COLOR[s.status],
  })),
);

// ==================== TREND CHARTS (REAL timeSeries) ====================
// The detail response carries real [ts, value][] series (latency / requestRate /
// errorRate). We render them directly — no fabrication. When a series is absent
// the chart renders empty (never seeded). Do NOT set grid/legend/dataZoom —
// TfoChartPanel injects the standard TFO bottom stack (AGT10013 mini pattern).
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

const requestRateOption = computed<EChartsOption>(() =>
  buildLineOption(
    [{ name: t("monitoring.serviceMap.chart.requestRateTitle"), color: "#06d6a0", data: props.metrics?.timeSeries?.requestRate ?? [] }],
    "/min",
  ),
);
const errorRateOption = computed<EChartsOption>(() =>
  buildLineOption(
    [{ name: t("monitoring.serviceMap.chart.errorRateTitle"), color: "#ef476f", data: props.metrics?.timeSeries?.errorRate ?? [] }],
    "%",
  ),
);
const latencyOption = computed<EChartsOption>(() =>
  buildLineOption(
    [{ name: t("monitoring.serviceMap.chart.latencyTitle"), color: "#3b82f6", data: props.metrics?.timeSeries?.latency ?? [] }],
    "ms",
  ),
);
</script>

<template>
  <TfoDetailPanel
    :title="title"
    :subtitle="service ? `${service.type} · ${service.namespace}` : undefined"
    icon="carbon:network-3"
  >
    <template #title-extra>
      <TfoBadge
        v-if="service"
        :status="service.status === 'unhealthy' ? 'down' : service.status === 'degraded' ? 'degraded' : service.status === 'healthy' ? 'healthy' : 'unknown'"
      >
        {{ service.status }}
      </TfoBadge>
    </template>

    <!-- Footer — global TfoButton close (Right-Panel standard) -->
    <template
      v-if="service"
      #foot
    >
      <div class="drawer-footer">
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

    <!-- KPI strip — 8 small stat cards (real values from the selected node) -->
    <template
      v-if="service"
      #stats
    >
      <div class="grid grid--stats">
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
          value-color="#3b82f6"
          :label="t('monitoring.serviceMap.detail.avgLatency')"
          :value="`${service.metrics.avgLatency}ms`"
        />
        <TfoStatCard
          size="small"
          icon="carbon:meter-alt"
          value-color="#22c55e"
          :label="t('monitoring.serviceMap.detail.availability')"
          :value="`${service.metrics.availability}%`"
        />
        <TfoStatCard
          size="small"
          icon="carbon:chart-line"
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

    <!-- Identity / metadata -->
    <TfoKeyValueColor
      :title="t('monitoring.serviceMap.info.title')"
      icon="carbon:information"
      :rows="infoRows"
    />

    <NSpin :show="loading">
      <TfoKeyValueColor
        :title="t('monitoring.serviceMap.insights.resourceUtilization')"
        icon="carbon:meter"
        :rows="utilizationRows"
      />
    </NSpin>

    <TfoKeyValueColor
      :title="t('monitoring.serviceMap.dg.errorBreakdown')"
      icon="carbon:warning-alt"
      :rows="errorRows"
    />

    <!-- RED trend mini-charts — grouped in ONE TfoSectionCard (grid grid--2) -->
    <TfoSectionCard
      v-if="service"
      :title="t('monitoring.serviceMap.detail.trends')"
      icon="carbon:chart-line"
    >
      <div class="grid grid--2">
        <TfoChartPanel
          widget-id="SVM10921"
          signal="metrics"
          icon="chart-line"
          unit="/min"
          :height="CHART_HEIGHT_MINI"
          :title="t('monitoring.serviceMap.chart.requestRateTitle')"
          :subtitle="t('monitoring.serviceMap.chart.requestRateDesc')"
          :description="t('monitoring.serviceMap.chart.requestRateDesc')"
          :option="requestRateOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="SVM10922"
          signal="metrics"
          icon="chart-line"
          unit="%"
          :height="CHART_HEIGHT_MINI"
          :title="t('monitoring.serviceMap.chart.errorRateTitle')"
          :subtitle="t('monitoring.serviceMap.chart.errorRateDesc')"
          :description="t('monitoring.serviceMap.chart.errorRateDesc')"
          :option="errorRateOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>

      <!-- Latency — full width (SVM10923) -->
      <div class="grid" style="margin-top: 16px">
        <TfoChartPanel
          widget-id="SVM10923"
          signal="metrics"
          icon="chart-line"
          unit="ms"
          :height="CHART_HEIGHT_MINI"
          :title="t('monitoring.serviceMap.chart.latencyTitle')"
          :subtitle="t('monitoring.serviceMap.chart.latencyDesc')"
          :description="t('monitoring.serviceMap.chart.latencyDesc')"
          :option="latencyOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <NSpin :show="loading">
      <TfoKeyValueColor
        :title="t('monitoring.serviceMap.insights.topEndpoints')"
        icon="carbon:api"
        :rows="endpointRows"
        :empty-text="t('monitoring.serviceMap.dg.noEndpoints')"
      />
    </NSpin>

    <TfoKeyValueColor
      :title="t('monitoring.serviceMap.dg.upstream')"
      icon="carbon:arrow-up"
      :rows="upstreamRows"
      :empty-text="t('monitoring.serviceMap.deps.noIncoming')"
    />

    <TfoKeyValueColor
      :title="t('monitoring.serviceMap.dg.downstream')"
      icon="carbon:arrow-down"
      :rows="downstreamRows"
      :empty-text="t('monitoring.serviceMap.deps.noOutgoing')"
    />

    <!-- Events — shared global Events pattern (TfoHistoryTimeline) -->
    <ServiceMapEventsSection
      v-if="service"
      :name="service.name"
      :source="service.name"
    />

    <!-- View Raw JSON — standard TfoRawJsonSection -->
    <TfoRawJsonSection
      v-if="service"
      :data="rawJsonData"
      :label="t('monitoring.serviceMap.dg.rawJson')"
      :title="t('common.viewRawJson')"
      icon="code"
      :default-open="false"
      class="tfo-rawjson-section detail-section"
    />
  </TfoDetailPanel>
</template>
