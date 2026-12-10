<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// Async-loaded section of AgentDetailsPanel: resource usage table + trend
// charts. Owns its own health-history fetch + refresh timer so it loads and
// streams in parallel with the other panel sections.
import { computed, ref, watch, onMounted, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import { TfoKeyValueColor, TfoSectionCard, type ColorKeyValueRow } from "@/platform";
import { SERIES_COLORS } from "@/platform/charts/chart-colors";
import type { EChartsOption } from "echarts";
import type { AgentInfo } from "@/types/agent";
import { formatBytes } from "@/utils/format";
import { config } from "@/config";
import { agentsApi, type AgentHealthCheck } from "@/api";
import { generateChartSeries } from "@/utils/telemetry";
import { useAppStore } from "@/store";

const props = defineProps<{
  show: boolean;
  agent: AgentInfo;
}>();

const appStore = useAppStore();
const { t } = useI18n();

const mockTimeOpts = computed(() => ({
  start: appStore.globalTimeRange.start,
  end: appStore.globalTimeRange.end,
}));

// ─── Real health history for charts ─────────────────────────────────────────
const healthChecks = ref<AgentHealthCheck[]>([]);
const healthLoading = ref(false);

async function fetchHealth(agentId: string) {
  healthLoading.value = true;
  try {
    const from = new Date(appStore.globalTimeRange.start).toISOString();
    const to = new Date(appStore.globalTimeRange.end).toISOString();
    const health = await agentsApi.getAgentHealth(agentId, { from, to, limit: config.limitDataMax });
    healthChecks.value = health.checks;
  } catch {
    healthChecks.value = [];
  } finally {
    healthLoading.value = false;
  }
}

// Fetch real health history when drawer opens, agent changes, or time range changes (skip in mock mode)
watch(
  [
    () => props.show,
    () => props.agent?.id,
    () => appStore.globalTimeRange.start,
    () => appStore.globalTimeRange.end,
  ],
  ([visible, id]) => {
    if (config.useMock) return; // mock mode uses generateChartSeries, no API call
    if (visible && id) fetchHealth(id);
    else if (!visible) healthChecks.value = [];
  },
  { immediate: true },
);

// Auto-refresh timer driven by the global refresh interval — only polls while the
// drawer is open with a selected agent (skips mock mode).
let refreshTimer: ReturnType<typeof setInterval> | null = null;
function startRefreshTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(() => {
      if (!config.useMock && props.show && props.agent?.id) {
        fetchHealth(props.agent.id);
      }
    }, appStore.refreshInterval);
  }
}
onMounted(() => startRefreshTimer());
onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer);
});
watch(() => appStore.refreshInterval, () => startRefreshTimer());

/**
 * Extract a numeric metric from a raw health check.
 * Handles both nested format (typed DTO) and flat Go systemInfo format.
 */
function extractMetric(
  check: AgentHealthCheck,
  nestedGetter: (m: any) => number | undefined,
  flatGetter: (si: any) => number | undefined,
): number | undefined {
  const m = check.metrics as any;
  if (!m) return undefined;
  // Nested format (cpu.usage, memory.usedPercent, ...)
  const direct = nestedGetter(m);
  if (direct != null) return direct;
  // Flat Go agent systemInfo format
  const si = m.systemInfo || m.system_info;
  if (si) return flatGetter(si);
  return undefined;
}

/** Build a chart series from health checks using a metric extractor */
function buildSeries(
  name: string,
  checks: AgentHealthCheck[],
  nestedGetter: (m: any) => number | undefined,
  flatGetter: (si: any) => number | undefined,
): { name: string; data: [number, number][] }[] {
  const points: [number, number][] = [];
  // Reverse so oldest is first (backend returns DESC)
  for (const check of [...checks].reverse()) {
    const ts = new Date(check.checkedAt).getTime();
    const val = extractMetric(check, nestedGetter, flatGetter);
    if (val != null) points.push([ts, val]);
  }
  // Return empty array (not undefined) so overrideSeries keeps autoRun=false
  return [{ name, data: points }];
}

const agentName = computed(() => props.agent?.name || t("monitoring.agent.agentFallbackLower"));

// ─── Chart series: real data (useMock=false) or generated (useMock=true) ────

const cpuSeries = computed(() => {
  if (config.useMock) {
    if (!props.agent?.metrics?.cpu) return undefined;
    return [
      generateChartSeries(
        agentName.value,
        props.agent.metrics.cpu.usage || 0,
        (props.agent.metrics.cpu.usage || 0) * 0.15,
        mockTimeOpts.value,
      ),
    ];
  }
  return buildSeries(
    agentName.value,
    healthChecks.value,
    (m) => m.cpu?.usage,
    (si) => si.cpuUsage,
  );
});

const memorySeries = computed(() => {
  if (config.useMock) {
    if (!props.agent?.metrics?.memory) return undefined;
    return [
      generateChartSeries(
        agentName.value,
        props.agent.metrics.memory.usedPercent || 0,
        (props.agent.metrics.memory.usedPercent || 0) * 0.1,
        mockTimeOpts.value,
      ),
    ];
  }
  return buildSeries(
    agentName.value,
    healthChecks.value,
    (m) => m.memory?.usedPercent,
    (si) => si.memoryUsage,
  );
});

const diskSeries = computed(() => {
  if (config.useMock) {
    if (!props.agent?.metrics?.disk?.length) return undefined;
    return [
      generateChartSeries(
        agentName.value,
        props.agent.metrics.disk[0].usedPercent || 0,
        (props.agent.metrics.disk[0].usedPercent || 0) * 0.05,
        mockTimeOpts.value,
      ),
    ];
  }
  return buildSeries(
    agentName.value,
    healthChecks.value,
    (m) => m.disk?.[0]?.usedPercent,
    (si) => si.diskUsage,
  );
});

const networkSeries = computed(() => {
  if (config.useMock) {
    const n = props.agent?.metrics?.network?.[0];
    const baseRecv = (n?.bytesRecv || 1024) / 1024 / 1024;
    const baseSent = (n?.bytesSent || 512) / 1024 / 1024;
    return [
      {
        ...generateChartSeries(
          agentName.value,
          baseRecv,
          baseRecv * 0.2,
          mockTimeOpts.value,
        ),
        name: "In",
        color: "#22c55e",
      },
      {
        ...generateChartSeries(
          agentName.value,
          baseSent,
          baseSent * 0.15,
          mockTimeOpts.value,
        ),
        name: "Out",
        color: "#3b82f6",
      },
    ];
  }

  // Real data from health checks — separate recv + sent series
  const recvPts: [number, number][] = [];
  const sentPts: [number, number][] = [];
  for (const check of [...healthChecks.value].reverse()) {
    const m = check.metrics as any;
    if (!m) continue;
    const ts = new Date(check.checkedAt).getTime();

    let recv = 0;
    let sent = 0;
    // 1. Nested typed format (metrics.network[])
    if (m.network?.[0]) {
      const n = m.network[0];
      recv = (n.bytesRecv || 0) / 1024;
      sent = (n.bytesSent || 0) / 1024;
    }
    // 2. Flat Go systemInfo format
    if (recv === 0 && sent === 0) {
      const si = m.systemInfo || m.system_info;
      if (si) {
        recv = (si.networkBytesRecv || 0) / 1024;
        sent = (si.networkBytesSent || 0) / 1024;
        // 3. Per-interface array fallback (networkInterfaces[])
        if (recv === 0 && sent === 0) {
          const ifaces = si.networkInterfaces || si.network_interfaces;
          if (Array.isArray(ifaces)) {
            for (const iface of ifaces) {
              recv += (iface.bytesRecv || iface.bytes_recv || 0) / 1024;
              sent += (iface.bytesSent || iface.bytes_sent || 0) / 1024;
            }
          }
        }
      }
    }
    if (recv > 0 || sent > 0) {
      recvPts.push([ts, recv]);
      sentPts.push([ts, sent]);
    }
  }
  const result: { name: string; data: [number, number][]; color: string }[] =
    [];
  if (recvPts.length)
    result.push({ name: "In", data: recvPts, color: "#22c55e" });
  if (sentPts.length)
    result.push({ name: "Out", data: sentPts, color: "#3b82f6" });
  // Return array (even if empty) so overrideSeries keeps autoRun=false
  return result.length ? result : [{ name: "In", data: [], color: "#22c55e" }, { name: "Out", data: [], color: "#3b82f6" }];
});

// Computed disk/network summaries for Resource Usage table
const diskSummary = computed(() => {
  const disks = props.agent?.metrics?.disk;
  if (!disks?.length) return null;
  const d = disks[0];
  return {
    total: d.total,
    used: d.used,
    free: d.free,
    usedPercent: d.usedPercent,
    path: d.path,
  };
});

const networkSummary = computed(() => {
  // 1. Try agent snapshot metrics
  const nets = props.agent?.metrics?.network;
  if (nets?.length) {
    const n = nets[0];
    if (n.bytesRecv || n.bytesSent) {
      return {
        bytesRecv: n.bytesRecv || 0,
        bytesSent: n.bytesSent || 0,
        iface: n.interface || "",
      };
    }
  }
  // 2. Fallback: derive from latest health check (same extraction as networkSeries)
  for (const check of healthChecks.value) {
    const m = check.metrics as any;
    if (!m) continue;
    // Flat systemInfo totals
    const si = m.systemInfo || m.system_info;
    if (si) {
      let recv = si.networkBytesRecv || 0;
      let sent = si.networkBytesSent || 0;
      // Per-interface array
      if (recv === 0 && sent === 0) {
        const ifaces = si.networkInterfaces || si.network_interfaces;
        if (Array.isArray(ifaces)) {
          for (const iface of ifaces) {
            recv += iface.bytesRecv || iface.bytes_recv || 0;
            sent += iface.bytesSent || iface.bytes_sent || 0;
          }
        }
      }
      if (recv > 0 || sent > 0)
        return { bytesRecv: recv, bytesSent: sent, iface: "" };
    }
  }
  return { bytesRecv: 0, bytesSent: 0, iface: "" };
});

// ─── Resource Usage rows (TfoKeyValueColor — global colorful info-table) ──────
const collapsedTrends = ref(false);

const resourceRows = computed<ColorKeyValueRow[]>(() => {
  const rows: ColorKeyValueRow[] = [
    {
      key: t("monitoring.agent.cpuUsage"),
      value: `${(props.agent.metrics?.cpu?.usage ?? 0).toFixed(1)}%`,
      icon: "carbon:chip",
      iconColor: "#3b82f6",
      mono: true,
    },
    {
      key: t("monitoring.agent.memoryUsage"),
      value: `${formatBytes(props.agent.metrics?.memory?.used ?? 0)} / ${formatBytes(
        props.agent.metrics?.memory?.total ?? 0,
      )} (${(props.agent.metrics?.memory?.usedPercent ?? 0).toFixed(1)}%)`,
      icon: "ph:memory-fill",
      iconColor: "#8b5cf6",
      mono: true,
    },
  ];
  if (diskSummary.value) {
    rows.push({
      key: t("monitoring.agent.diskUsage"),
      value: `${formatBytes(diskSummary.value.used)} / ${formatBytes(
        diskSummary.value.total,
      )} (${diskSummary.value.usedPercent.toFixed(1)}%)`,
      icon: "carbon:data-volume",
      iconColor: "#14b8a6",
      mono: true,
    });
  }
  rows.push({
    key: t("monitoring.agent.networkIo"),
    value: `${formatBytes(networkSummary.value.bytesRecv)} recv / ${formatBytes(
      networkSummary.value.bytesSent,
    )} sent`,
    icon: "carbon:network-3",
    iconColor: "#f59e0b",
    mono: true,
  });
  return rows;
});

// ─── Chart option builders (mirrors HOM10005 Overview chart styling) ─────────

const axisLineStyle = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };

function hhmm(v: number): string {
  const d = new Date(v);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * Build a line/area chart option matching the HOM10005 Overview reference:
 * time axis with muted grid, circle symbols, per-series brand colors, a soft
 * area gradient and series-focus emphasis. NOTE: intentionally sets NO `tooltip`
 * — TfoChart injects the standard TFO tooltip (themed, timezone-aware) only when
 * the caller omits one, and derives the y-axis formatter from the panel `unit`.
 */
function buildLineOption(
  series?: Array<{ name: string; data: Array<[number, number]>; color?: string }>,
): EChartsOption {
  if (!series?.length) return { series: [] };
  return {
    // MINI chart: TfoChart's default layout reserves grid.bottom:86 for a zoom
    // slider + bottom legend — on a 160px minigraph that's >half the height, so
    // the plot is tiny and the x-axis/slider look sparse with empty bands.
    // Override to a compact grid, inside-only zoom (no slider), and no legend.
    // dataZoom: [{ type: "inside", start: 0, end: 100 }],
    // legend: { show: false },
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
const networkOption = computed((): EChartsOption => buildLineOption(networkSeries.value ?? []));
</script>

<template>
  <!-- Resource Usage -->
  <TfoKeyValueColor
    :title="t('monitoring.agent.resourceUsage')"
    icon="carbon:meter"
    :rows="resourceRows"
  />

  <!-- Resource Usage Trends — 2 columns × 2 rows -->
  <TfoSectionCard
    :title="t('monitoring.agent.resourceUsageTrends')"
    icon="carbon:chart-line"
    v-model:collapsed="collapsedTrends"
  >
    <div class="grid grid--2">
      <TfoChartPanel
        :title="t('monitoring.agent.cpuUsage')"
        :subtitle="t('monitoring.agent.cpuUsageSubtitle')"
        icon="carbon:chip"
        widget-id="AGT10013"
        signal="infrastructure"
        :description="t('monitoring.agent.miniCpuDesc')"
        :option="cpuOption"
        unit="%"
        :height="CHART_HEIGHT_MINI"
        :loading="healthLoading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('monitoring.agent.memoryUsage')"
        :subtitle="t('monitoring.agent.memoryUsageSubtitle')"
        icon="ph:memory-fill"
        widget-id="AGT10014"
        signal="infrastructure"
        :description="t('monitoring.agent.miniMemoryDesc')"
        :option="memoryOption"
        unit="%"
        :height="CHART_HEIGHT_MINI"
        :loading="healthLoading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('monitoring.agent.diskUsage')"
        :subtitle="t('monitoring.agent.diskUsageSubtitle')"
        icon="carbon:data-volume"
        widget-id="AGT10015"
        signal="infrastructure"
        :description="t('monitoring.agent.miniDiskDesc')"
        :option="diskOption"
        unit="%"
        :height="CHART_HEIGHT_MINI"
        :loading="healthLoading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('monitoring.agent.networkIo')"
        :subtitle="t('monitoring.agent.networkIoSubtitle')"
        icon="carbon:network-3"
        widget-id="AGT10016"
        signal="infrastructure"
        :description="t('monitoring.agent.miniNetworkDesc')"
        :option="networkOption"
        unit="KB"
        :height="CHART_HEIGHT_MINI"
        :loading="healthLoading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/agent/agent-components/AgentDetailsPanel.scss"></style>
