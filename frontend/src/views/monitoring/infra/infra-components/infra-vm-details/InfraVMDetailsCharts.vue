<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// Async-loaded section of InfraVMDetailsPanel: resource usage table + trend
// charts. Owns its own ClickHouse metrics fetch + refresh timer so it loads
// and streams in parallel with the other panel sections.
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import { TfoKeyValueColor, TfoSectionCard, type ColorKeyValueRow } from "@/platform";
import { SERIES_COLORS } from "@/platform/charts/chart-colors";
import type { EChartsOption } from "echarts";
import type { InfraVirtualMachine } from "@/types/agent";
import { formatBytes, formatPercent } from "@/utils/format";
import { calculateUtilization, generateChartSeries } from "@/utils/telemetry";
import { infrastructureApi } from "@/api";
import { config } from "@/config";
import { useAppStore } from "@/store";
import type { ChartSeries } from "@/types/dashboard";

const props = defineProps<{
  show: boolean;
  vm: InfraVirtualMachine;
}>();

const { t } = useI18n();
const appStore = useAppStore();
const mockTimeOpts = computed(() => ({ start: appStore.globalTimeRange.start, end: appStore.globalTimeRange.end }));

// ─── Real ClickHouse time-series data ──────────────────────────────
// Stores raw metric records grouped by metric_name → ChartSeries
const realMetrics = ref<Map<string, ChartSeries>>(new Map());
const metricsLoading = ref(false);

// Bumped by the auto-refresh timer to force the metric fetch watcher to re-run.
const refreshTick = ref(0);

// Fetch real metrics from ClickHouse when the drawer opens with a VM (re-fetches on time range change)
watch(
  () =>
    [
      props.show && props.vm?.id,
      appStore.globalTimeRange.start,
      appStore.globalTimeRange.end,
      refreshTick.value,
    ] as const,
  async ([active]) => {
    if (!active || !props.vm || config.useMock) return;
    metricsLoading.value = true;
    try {
      const from = new Date(appStore.globalTimeRange.start).toISOString();
      const to = new Date(appStore.globalTimeRange.end).toISOString();
      const records = await infrastructureApi.getVMMetrics(props.vm.id, {
        from,
        to,
        limit: config.limitDataMax,
      });
      const grouped = new Map<string, [number, number][]>();
      for (const r of records) {
        const ts =
          typeof r.timestamp === "string"
            ? new Date(r.timestamp + "Z").getTime()
            : r.timestamp;
        if (!grouped.has(r.metric_name)) grouped.set(r.metric_name, []);
        grouped.get(r.metric_name)!.push([ts, r.value]);
      }
      const result = new Map<string, ChartSeries>();
      const vmName = props.vm.name;
      for (const [name, data] of grouped) {
        data.sort((a, b) => a[0] - b[0]); // Sort by timestamp ASC
        result.set(name, { name: vmName, data });
      }
      realMetrics.value = result;
    } catch (e) {
      console.error("Failed to fetch VM metrics:", e);
      realMetrics.value = new Map();
    } finally {
      metricsLoading.value = false;
    }
  },
  { immediate: true },
);

// Auto-refresh timer follows the global refresh interval (re-fetches while drawer is open)
let refreshTimer: ReturnType<typeof setInterval> | null = null;
function startRefreshTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(() => {
      refreshTick.value++;
    }, appStore.refreshInterval);
  }
}
onMounted(() => startRefreshTimer());
onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer);
});
watch(() => appStore.refreshInterval, () => startRefreshTimer());

// When useMock=true → mock generator
// When useMock=false → real ClickHouse, with snapshot fallback when no data yet
function seriesFor(
  metricName: string,
  mockFn: () => ChartSeries,
): ChartSeries[] | undefined {
  if (!props.vm) return undefined;
  if (metricsLoading.value) return undefined; // show loading spinner
  const series = realMetrics.value.get(metricName);
  if (series) return [series];
  // Fallback: snapshot-based approximation so minigraph always renders
  return [mockFn()];
}

const cpuSeries = computed(() =>
  seriesFor("cpu.usage", () =>
    generateChartSeries(
      props.vm!.name,
      props.vm!.cpu.usage,
      props.vm!.cpu.usage * 0.15,
      mockTimeOpts.value,
    ),
  ),
);

const memorySeries = computed(() =>
  seriesFor("memory.usedPercent", () => {
    const base = calculateUtilization(
      props.vm!.memory.used,
      props.vm!.memory.total,
    );
    return generateChartSeries(props.vm!.name, base, base * 0.1, mockTimeOpts.value);
  }),
);

const diskSeries = computed(() =>
  seriesFor("disk.usedPercent", () => {
    const base = calculateUtilization(
      props.vm!.disk.used,
      props.vm!.disk.total,
    );
    return generateChartSeries(props.vm!.name, base, base * 0.08, mockTimeOpts.value);
  }),
);

const networkIOSeries = computed(() => {
  if (!props.vm) return undefined;
  if (metricsLoading.value) return undefined;
  const recv = realMetrics.value.get("network.bytesRecv");
  const sent = realMetrics.value.get("network.bytesSent");
  if (recv || sent) {
    const result: ChartSeries[] = [];
    if (recv) result.push({ ...recv, name: "recv", color: "#22c55e" });
    if (sent) result.push({ ...sent, name: "sent", color: "#3b82f6" });
    return result;
  }
  // Fallback: snapshot-based approximation
  const baseIn = props.vm.network.bytesIn / 1024 / 1024;
  const baseOut = props.vm.network.bytesOut / 1024 / 1024;
  return [
    { ...generateChartSeries(props.vm.name, baseIn, baseIn * 0.2, mockTimeOpts.value), name: "recv", color: "#22c55e" },
    { ...generateChartSeries(props.vm.name, baseOut, baseOut * 0.15, mockTimeOpts.value), name: "sent", color: "#3b82f6" },
  ];
});

// Muted axis styling to mirror the AGT10013 "Resource Usage Trends" reference.
const axisLineStyle = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };

function hhmm(v: number): string {
  const d = new Date(v);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * Build a line/area chart option matching the AGT10013 reference: time axis with
 * muted grid, circle symbols, per-series brand colors, a soft area gradient and
 * series-focus emphasis. Sets NO grid/legend/dataZoom/tooltip — TfoChart injects
 * the standard TFO layout + timezone-aware tooltip and derives the y-axis
 * formatter from the panel `unit`.
 */
function buildLineOption(series?: ChartSeries[]): EChartsOption {
  if (!series?.length) return { series: [] };
  return {
    xAxis: {
      type: "time",
      axisLine: axisLineStyle,
      axisLabel: { ...axisLabelStyle, formatter: (v: number) => hhmm(v) },
    },
    yAxis: {
      type: "value",
      splitLine: splitLineStyle,
      axisLabel: axisLabelStyle,
    },
    series: series.map((s, i) => {
      const color = s.color ?? (SERIES_COLORS[i % SERIES_COLORS.length] as string);
      return {
        name: s.name,
        type: "line",
        data: s.data,
        smooth: true,
        showSymbol: true,
        symbol: "circle",
        symbolSize: 5,
        emphasis: { focus: "series", itemStyle: { borderWidth: 2, borderColor: "#fff" } },
        lineStyle: { width: 2, color },
        itemStyle: { color },
        areaStyle: {
          opacity: 0.85,
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${color}40` },
              { offset: 1, color: `${color}05` },
            ],
          },
        },
      };
    }),
  };
}

const cpuOption = computed((): EChartsOption => buildLineOption(cpuSeries.value ?? []));
const memoryOption = computed((): EChartsOption => buildLineOption(memorySeries.value ?? []));
const diskOption = computed((): EChartsOption => buildLineOption(diskSeries.value ?? []));
const networkOption = computed((): EChartsOption => buildLineOption(networkIOSeries.value ?? []));

const collapsedTrends = ref(false);

const resourceRows = computed<ColorKeyValueRow[]>(() => [
  { key: t("monitoring.infra.detail.row.cpuUsage"), value: formatPercent(props.vm.cpu.usage), icon: "carbon:chip", iconColor: "#3b82f6", mono: true },
  {
    key: t("monitoring.infra.detail.row.memoryUsage"),
    value: `${formatBytes(props.vm.memory.used)} / ${formatBytes(props.vm.memory.total)} (${formatPercent(calculateUtilization(props.vm.memory.used, props.vm.memory.total))})`,
    icon: "ph:memory-fill",
    iconColor: "#8b5cf6",
    mono: true,
  },
  {
    key: t("monitoring.infra.detail.row.diskUsage"),
    value: `${formatBytes(props.vm.disk.used)} / ${formatBytes(props.vm.disk.total)} (${formatPercent(calculateUtilization(props.vm.disk.used, props.vm.disk.total))})`,
    icon: "carbon:data-volume",
    iconColor: "#14b8a6",
    mono: true,
  },
  { key: t("monitoring.infra.detail.row.networkIn"), value: formatBytes(props.vm.network.bytesIn), icon: "carbon:arrow-down", iconColor: "#22c55e", mono: true },
  { key: t("monitoring.infra.detail.row.networkOut"), value: formatBytes(props.vm.network.bytesOut), icon: "carbon:arrow-up", iconColor: "#f59e0b", mono: true },
]);
</script>

<template>
  <!-- Resource Usage -->
  <TfoKeyValueColor
    :title="t('monitoring.infra.detail.resourceUsage')"
    icon="carbon:meter"
    :rows="resourceRows"
  />

  <!-- Resource Usage Trends — 2 columns × 2 rows -->
  <TfoSectionCard
    :title="t('monitoring.infra.detail.resourceUsageTrends')"
    icon="carbon:chart-line"
    v-model:collapsed="collapsedTrends"
  >
    <div class="grid grid--2">
      <TfoChartPanel
        :title="t('monitoring.infra.chart.vmCpuUsage')"
        :subtitle="t('monitoring.infra.chart.vmCpuUsageSubtitle')"
        icon="carbon:chip"
        widget-id="INF10025"
        signal="infrastructure"
        :description="t('monitoring.infra.chart.vmCpuUsageDesc')"
        :option="cpuOption"
        unit="%"
        :height="CHART_HEIGHT_MINI"
        :loading="metricsLoading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('monitoring.infra.chart.vmMemoryUsage')"
        :subtitle="t('monitoring.infra.chart.vmMemoryUsageSubtitle')"
        icon="ph:memory-fill"
        widget-id="INF10026"
        signal="infrastructure"
        :description="t('monitoring.infra.chart.vmMemoryUsageDesc')"
        :option="memoryOption"
        unit="%"
        :height="CHART_HEIGHT_MINI"
        :loading="metricsLoading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('monitoring.infra.chart.vmDiskUsage')"
        :subtitle="t('monitoring.infra.chart.vmDiskUsageSubtitle')"
        icon="carbon:data-volume"
        widget-id="INF10027"
        signal="infrastructure"
        :description="t('monitoring.infra.chart.vmDiskUsageDesc')"
        :option="diskOption"
        unit="%"
        :height="CHART_HEIGHT_MINI"
        :loading="metricsLoading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('monitoring.infra.chart.vmNetworkIo')"
        :subtitle="t('monitoring.infra.chart.vmNetworkIoSubtitle')"
        icon="carbon:network-3"
        widget-id="INF10028"
        signal="infrastructure"
        :description="t('monitoring.infra.chart.vmNetworkIoDesc')"
        :option="networkOption"
        unit="B"
        :height="CHART_HEIGHT_MINI"
        :loading="metricsLoading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/infra-components/InfraVMDetailsPanel.scss"></style>
