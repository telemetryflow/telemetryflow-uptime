<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { EChartsOption } from "echarts";
import type { InfraVirtualMachine } from "@/types/agent";
import { infrastructureApi } from "@/api";
import { config } from "@/config";
import { generateChartSeries } from "@/utils/telemetry";
import { VM_COLORS } from "@/utils";
import { useInfraStore, useAppStore } from "@/store";
import type { ChartSeries } from "@/types/dashboard";

interface Props {
  /** When set, both graphs filter to this VM's series only. */
  vm?: InfraVirtualMachine | null;
}

const props = defineProps<Props>();
const { t } = useI18n();
const infraStore = useInfraStore();
const appStore = useAppStore();
const mockTimeOpts = computed(() => ({ start: appStore.globalTimeRange.start, end: appStore.globalTimeRange.end }));

// ─── Real ClickHouse time-series data ─────────────────────────────────────────

const realMetrics = ref<Map<string, [number, number][]>>(new Map());
const allVMsMetrics = ref<Map<string, Map<string, [number, number][]>>>(
  new Map(),
);
const loading = ref(false);

// Bumped by the auto-refresh timer to force the metric fetch watchers to re-run.
const refreshTick = ref(0);

function groupRecords(records: any[]): Map<string, [number, number][]> {
  const grouped = new Map<string, [number, number][]>();
  for (const r of records) {
    const ts =
      typeof r.timestamp === "string"
        ? new Date(r.timestamp + "Z").getTime()
        : r.timestamp;
    // TCP connection states share one metric_name, differentiated by a `state`
    // label — key them as `metric_name|state` so each state becomes its own series.
    const stateLabel = r.labels?.state;
    const key = stateLabel ? `${r.metric_name}|${stateLabel}` : r.metric_name;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push([ts, r.value]);
  }
  for (const pts of grouped.values()) pts.sort((a, b) => a[0] - b[0]);
  return grouped;
}

// Single-VM filtered mode (re-fetches when time range changes)
watch(
  () =>
    [
      props.vm?.id,
      appStore.globalTimeRange.start,
      appStore.globalTimeRange.end,
      refreshTick.value,
    ] as const,
  async ([id]) => {
    if (!id || config.useMock) {
      realMetrics.value = new Map();
      return;
    }
    loading.value = true;
    try {
      const from = new Date(appStore.globalTimeRange.start).toISOString();
      const to = new Date(appStore.globalTimeRange.end).toISOString();
      const records = await infrastructureApi.getVMMetrics(id, {
        from,
        to,
        limit: config.limitDataMax,
      });
      realMetrics.value = groupRecords(records);
    } catch {
      realMetrics.value = new Map();
    } finally {
      loading.value = false;
    }
  },
  { immediate: true },
);

// All-VMs non-filtered mode (re-fetches when time range changes)
watch(
  () =>
    [
      !props.vm && !config.useMock
        ? infraStore.filteredVMs.slice(0, 10).map((v) => v.id)
        : null,
      appStore.globalTimeRange.start,
      appStore.globalTimeRange.end,
      refreshTick.value,
    ] as const,
  async ([ids]) => {
    if (!ids || ids.length === 0) {
      allVMsMetrics.value = new Map();
      return;
    }
    loading.value = true;
    try {
      const from = new Date(appStore.globalTimeRange.start).toISOString();
      const to = new Date(appStore.globalTimeRange.end).toISOString();
      const results = await Promise.allSettled(
        ids.map(async (id) => {
          const records = await infrastructureApi.getVMMetrics(id, {
            from,
            to,
            limit: config.limitDataMax,
          });
          return [id, groupRecords(records)] as [
            string,
            Map<string, [number, number][]>,
          ];
        }),
      );
      const map = new Map<string, Map<string, [number, number][]>>();
      for (const r of results) {
        if (r.status === "fulfilled") map.set(r.value[0], r.value[1]);
      }
      allVMsMetrics.value = map;
    } catch {
      allVMsMetrics.value = new Map();
    } finally {
      loading.value = false;
    }
  },
  { immediate: true, deep: true },
);

// Auto-refresh timer follows the global refresh interval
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

// ─── Helpers ──────────────────────────────────────────────────────────────────

const collapsed = ref(false);
const isFiltered = computed(() => !!props.vm);
const vmName = computed(() => props.vm?.name ?? "VM");

// ─── Network I/O (bytes recv + sent) ─────────────────────────────────────────

const networkSeries = computed((): ChartSeries[] | undefined => {
  if (isFiltered.value && props.vm) {
    const tag = `${props.vm.name} (${props.vm.id.slice(0, 8)})`;
    if (config.useMock) {
      const baseIn = props.vm.network.bytesIn ?? 0;
      const baseOut = props.vm.network.bytesOut ?? 0;
      return [
        {
          ...generateChartSeries(`${tag} In`, baseIn, baseIn * 0.2, mockTimeOpts.value),
          color: "#22c55e",
        },
        {
          ...generateChartSeries(`${tag} Out`, baseOut, baseOut * 0.15, mockTimeOpts.value),
          color: "#3b82f6",
        },
      ];
    }
    // Real: separate In / Out series from ClickHouse
    const inPts = realMetrics.value.get("network.bytesRecv") ?? [];
    const outPts = realMetrics.value.get("network.bytesSent") ?? [];
    return [
      { name: `${tag} In`, data: inPts, color: "#22c55e" },
      { name: `${tag} Out`, data: outPts, color: "#3b82f6" },
    ];
  }
  const vms = infraStore.filteredVMs.slice(0, 10);
  if (vms.length === 0) return undefined;
  if (config.useMock) {
    const series: ChartSeries[] = [];
    vms.forEach((vm, i) => {
      const tag = `${vm.name} (${vm.id.slice(0, 8)})`;
      const baseIn = vm.network.bytesIn ?? 0;
      const baseOut = vm.network.bytesOut ?? 0;
      series.push(
        {
          ...generateChartSeries(`${tag} In`, baseIn, baseIn * 0.2, mockTimeOpts.value),
          color: VM_COLORS[i % VM_COLORS.length],
        },
        {
          ...generateChartSeries(`${tag} Out`, baseOut, baseOut * 0.15, mockTimeOpts.value),
          color: VM_COLORS[(i + 5) % VM_COLORS.length],
        },
      );
    });
    return series;
  }
  // Real: return separate In / Out ClickHouse time-series per VM
  const series: ChartSeries[] = [];
  vms.forEach((vm, i) => {
    const vmMetrics = allVMsMetrics.value.get(vm.id);
    const tag = `${vm.name} (${vm.id.slice(0, 8)})`;
    series.push(
      {
        name: `${tag} In`,
        data: vmMetrics?.get("network.bytesRecv") ?? [],
        color: VM_COLORS[i % VM_COLORS.length],
      },
      {
        name: `${tag} Out`,
        data: vmMetrics?.get("network.bytesSent") ?? [],
        color: VM_COLORS[(i + 5) % VM_COLORS.length],
      },
    );
  });
  return series;
});

// ─── Network Utilization (rate KB/s from consecutive deltas) ─────────────────

function computeRate(pts: [number, number][]): [number, number][] {
  const result: [number, number][] = [];
  for (let i = 1; i < pts.length; i++) {
    const dt = (pts[i][0] - pts[i - 1][0]) / 1000;
    if (dt <= 0) continue;
    result.push([
      pts[i][0],
      Math.max(0, (pts[i][1] - pts[i - 1][1]) / dt / 1024),
    ]);
  }
  return result;
}

const networkUtilSeries = computed((): ChartSeries[] | undefined => {
  if (isFiltered.value && props.vm) {
    const tag = `${props.vm.name} (${props.vm.id.slice(0, 8)})`;
    if (config.useMock) {
      const rateIn = (props.vm.network.bytesIn ?? 0) / 1024 / 60;
      const rateOut = (props.vm.network.bytesOut ?? 0) / 1024 / 60;
      return [
        {
          ...generateChartSeries(`${tag} In`, rateIn, rateIn * 0.3, mockTimeOpts.value),
          color: "#10b981",
        },
        {
          ...generateChartSeries(`${tag} Out`, rateOut, rateOut * 0.25, mockTimeOpts.value),
          color: "#f59e0b",
        },
      ];
    }
    // Real: compute rate from consecutive points, separate In / Out
    const inPts = realMetrics.value.get("network.bytesRecv") ?? [];
    const outPts = realMetrics.value.get("network.bytesSent") ?? [];
    return [
      { name: `${tag} In`, data: computeRate(inPts), color: "#10b981" },
      { name: `${tag} Out`, data: computeRate(outPts), color: "#f59e0b" },
    ];
  }
  const vms = infraStore.filteredVMs.slice(0, 10);
  if (vms.length === 0) return undefined;
  if (config.useMock) {
    const series: ChartSeries[] = [];
    vms.forEach((vm, i) => {
      const tag = `${vm.name} (${vm.id.slice(0, 8)})`;
      const rateIn = (vm.network.bytesIn ?? 0) / 1024 / 60;
      const rateOut = (vm.network.bytesOut ?? 0) / 1024 / 60;
      series.push(
        {
          ...generateChartSeries(`${tag} In`, rateIn, rateIn * 0.3, mockTimeOpts.value),
          color: VM_COLORS[i % VM_COLORS.length],
        },
        {
          ...generateChartSeries(`${tag} Out`, rateOut, rateOut * 0.25, mockTimeOpts.value),
          color: VM_COLORS[(i + 5) % VM_COLORS.length],
        },
      );
    });
    return series;
  }
  // Real: compute rate from ClickHouse time-series, separate In / Out per VM
  const series: ChartSeries[] = [];
  vms.forEach((vm, i) => {
    const vmMetrics = allVMsMetrics.value.get(vm.id);
    const tag = `${vm.name} (${vm.id.slice(0, 8)})`;
    series.push(
      {
        name: `${tag} In`,
        data: computeRate(vmMetrics?.get("network.bytesRecv") ?? []),
        color: VM_COLORS[i % VM_COLORS.length],
      },
      {
        name: `${tag} Out`,
        data: computeRate(vmMetrics?.get("network.bytesSent") ?? []),
        color: VM_COLORS[(i + 5) % VM_COLORS.length],
      },
    );
  });
  return series;
});

function buildLineOption(series?: ChartSeries[]): EChartsOption {
  if (!series?.length) return { series: [] };
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    tooltip: { trigger: "axis" },
    series: series.map((s) => ({
      name: s.name,
      type: "line",
      data: s.data,
      color: s.color,
      smooth: true,
      showSymbol: s.data.length <= 100,
      symbol: "circle",
      symbolSize: 5,
      lineStyle: { width: 2 },
      areaStyle: { opacity: 0.08 },
    })),
  };
}

const networkOption = computed((): EChartsOption => buildLineOption(networkSeries.value ?? []));
const networkUtilOption = computed((): EChartsOption => buildLineOption(networkUtilSeries.value ?? []));

// ─── TCP Connection States (INF10023) ────────────────────────────────────────
// Fed from heartbeat systemInfo tallies (metric_name network.tcpConnectionStates,
// one series per state label). Aggregated across the visible VMs when unfiltered.

const TCP_STATE_LABELS = [
  "established", "time_wait", "close_wait", "listen",
  "syn_sent", "syn_recv", "fin_wait1", "fin_wait2", "last_ack", "closing",
] as const;
const TCP_STATE_METRIC = "network.tcpConnectionStates";

/** Element-wise sum of per-state time-series across multiple VMs, aligned by timestamp. */
function sumByTimestamp(seriesList: [number, number][][]): [number, number][] {
  const acc = new Map<number, number>();
  for (const pts of seriesList) {
    for (const [ts, val] of pts) acc.set(ts, (acc.get(ts) ?? 0) + val);
  }
  return [...acc.entries()].sort((a, b) => a[0] - b[0]);
}

const tcpStateSeries = computed((): ChartSeries[] | undefined => {
  if (config.useMock) return undefined;

  const perStateSources: Map<string, [number, number][][]> = new Map();
  const collect = (metrics?: Map<string, [number, number][]>) => {
    if (!metrics) return;
    for (const state of TCP_STATE_LABELS) {
      const pts = metrics.get(`${TCP_STATE_METRIC}|${state}`);
      if (pts?.length) {
        if (!perStateSources.has(state)) perStateSources.set(state, []);
        perStateSources.get(state)!.push(pts);
      }
    }
  };

  if (isFiltered.value && props.vm) {
    collect(realMetrics.value);
  } else {
    for (const vm of infraStore.filteredVMs.slice(0, 10)) {
      collect(allVMsMetrics.value.get(vm.id));
    }
  }

  if (perStateSources.size === 0) return undefined;
  const series: ChartSeries[] = [];
  let i = 0;
  for (const state of TCP_STATE_LABELS) {
    const sources = perStateSources.get(state);
    if (!sources?.length) continue;
    series.push({
      name: state.toUpperCase(),
      data: sumByTimestamp(sources),
      color: VM_COLORS[i % VM_COLORS.length],
    });
    i++;
  }
  return series;
});

const tcpStateOption = computed((): EChartsOption => buildLineOption(tcpStateSeries.value ?? []));

// ─── Host counter helpers (Conntrack INF10021 / Sockstat INF10022) ────────────
// Single-value-per-metric host counters, summed across the visible VMs. Populate
// once the TFO-Agent emits conntrack/sockstat in the heartbeat (nodeexporter data).

function collectMetricSources(metricName: string): [number, number][][] {
  const sources: [number, number][][] = [];
  const push = (metrics?: Map<string, [number, number][]>) => {
    const pts = metrics?.get(metricName);
    if (pts?.length) sources.push(pts);
  };
  if (isFiltered.value && props.vm) {
    push(realMetrics.value);
  } else {
    for (const vm of infraStore.filteredVMs.slice(0, 10)) {
      push(allVMsMetrics.value.get(vm.id));
    }
  }
  return sources;
}

function buildCounterSeries(
  specs: Array<{ metric: string; name: string; colorIdx: number }>,
): ChartSeries[] | undefined {
  if (config.useMock) return undefined;
  const series: ChartSeries[] = [];
  for (const spec of specs) {
    const sources = collectMetricSources(spec.metric);
    if (!sources.length) continue;
    series.push({
      name: spec.name,
      data: sumByTimestamp(sources),
      color: VM_COLORS[spec.colorIdx % VM_COLORS.length],
    });
  }
  return series.length ? series : undefined;
}

const conntrackSeries = computed((): ChartSeries[] | undefined =>
  buildCounterSeries([
    { metric: "network.conntrackEntries", name: "Entries", colorIdx: 0 },
    { metric: "network.conntrackLimit", name: "Limit", colorIdx: 5 },
  ]),
);
const conntrackOption = computed((): EChartsOption => buildLineOption(conntrackSeries.value ?? []));

const sockstatSeries = computed((): ChartSeries[] | undefined =>
  buildCounterSeries([
    { metric: "network.sockstatTcpInuse", name: "TCP in-use", colorIdx: 1 },
    { metric: "network.sockstatTcpTimeWait", name: "TIME_WAIT", colorIdx: 3 },
    { metric: "network.sockstatUdpInuse", name: "UDP in-use", colorIdx: 6 },
    { metric: "network.sockstatSocketsUsed", name: "Sockets used", colorIdx: 8 },
  ]),
);
const sockstatOption = computed((): EChartsOption => buildLineOption(sockstatSeries.value ?? []));

// ─── Network Errors (INF10024) ───────────────────────────────────────────────
// Inbound/outbound interface error counters (from /proc/net/dev), summed across
// the visible VMs. Requires the TFO-Agent nodeexporter collector (netdev) to be
// enabled. Mock mode falls back to generated series around zero to keep the
// panel visible without real data.

const networkErrorsSeries = computed((): ChartSeries[] | undefined => {
  if (config.useMock) {
    // Mock: tiny near-zero error rates so the panel still renders.
    return [
      {
        ...generateChartSeries("Inbound errors", 0.4, 0.3, {
          ...mockTimeOpts.value,
          trend: "stable",
          noise: 0.6,
        }),
        color: "#ef476f",
      },
      {
        ...generateChartSeries("Outbound errors", 0.2, 0.15, {
          ...mockTimeOpts.value,
          trend: "stable",
          noise: 0.6,
        }),
        color: "#f59e0b",
      },
    ];
  }
  return buildCounterSeries([
    { metric: "network.errIn", name: "Inbound errors", colorIdx: 9 },
    { metric: "network.errOut", name: "Outbound errors", colorIdx: 4 },
  ]);
});
const networkErrorsOption = computed((): EChartsOption => {
  const series = networkErrorsSeries.value;
  // ZERO BASELINE: when there is no real error data (collector not enabled /
  // no errors recorded — the happy path!), render a flat 0-value line instead
  // of an empty/blank panel. Zero errors is valid signal, not an error state.
  if (!series?.length || series.every((s) => !s.data.length)) {
    const { start, end } = mockTimeOpts.value;
    const n = 24;
    const step = (end - start) / (n - 1);
    const zeros = Array.from({ length: n }, (_, i) => [
      Math.round(start + step * i),
      0,
    ]) as [number, number][];
    return buildLineOption([
      { name: "Inbound errors", data: zeros, color: "#ef476f" },
      { name: "Outbound errors", data: zeros, color: "#f59e0b" },
    ]);
  }
  return buildLineOption(series);
});
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.infra.section.networkMetrics')"
    icon="carbon:network-3"
    v-model:collapsed="collapsed"
  >
    <template
      v-if="isFiltered"
      #title-extra
    >
      <span class="section-badge badge-primary filter-inline-badge">
        <TfoIcon
          icon="carbon:filter"
          :size="11"
          style="margin-right: 4px"
        />
        {{ vmName }}
      </span>
    </template>
    <template #actions>
      <span class="section-badge badge-info">
        <span class="badge-number">6</span> {{ t('monitoring.infra.section.graphs') }}
      </span>
    </template>

    <!-- Graphs -->
    <div class="graphs-grid">
        <!-- VM Network I/O -->
        <TfoChartPanel
          :title="t('monitoring.infra.chart.vmNetworkIo')"
          :subtitle="t('monitoring.infra.chart.vmNetworkIoSubtitle')"
          icon="carbon:network-3"
          widget-id="INF10019"
          signal="infrastructure"
          unit="MB/s"
          :description="t('monitoring.infra.chart.vmNetworkIoDesc')"
          :option="networkOption"
          :loading="loading || infraStore.loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- VM Network Utilization -->
        <TfoChartPanel
          :title="t('monitoring.infra.chart.vmNetworkUtilization')"
          :subtitle="t('monitoring.infra.chart.vmNetworkUtilizationSubtitle')"
          icon="carbon:network-3"
          widget-id="INF10020"
          signal="infrastructure"
          unit="KB/s"
          :description="t('monitoring.infra.chart.vmNetworkUtilizationDesc')"
          :option="networkUtilOption"
          :loading="loading || infraStore.loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- TCP Connection States (from heartbeat systemInfo tallies) -->
        <TfoChartPanel
          :title="t('monitoring.infra.chart.tcpConnectionStates')"
          :subtitle="t('monitoring.infra.chart.tcpConnectionStatesSubtitle')"
          icon="carbon:network-3"
          widget-id="INF10023"
          signal="infrastructure"
          unit="connections"
          :description="t('monitoring.infra.chart.tcpConnectionStatesDesc')"
          :option="tcpStateOption"
          :loading="loading || infraStore.loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- Conntrack Table Usage (nodeexporter → heartbeat) -->
        <TfoChartPanel
          :title="t('monitoring.infra.chart.conntrackTableUsage')"
          :subtitle="t('monitoring.infra.chart.conntrackTableUsageSubtitle')"
          icon="carbon:network-3"
          widget-id="INF10021"
          signal="infrastructure"
          unit="entries"
          :description="t('monitoring.infra.chart.conntrackTableUsageDesc')"
          :option="conntrackOption"
          :loading="loading || infraStore.loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- Socket Statistics (nodeexporter → heartbeat) -->
        <TfoChartPanel
          :title="t('monitoring.infra.chart.socketStatistics')"
          :subtitle="t('monitoring.infra.chart.socketStatisticsSubtitle')"
          icon="carbon:network-3"
          widget-id="INF10022"
          signal="infrastructure"
          unit="sockets"
          :description="t('monitoring.infra.chart.socketStatisticsDesc')"
          :option="sockstatOption"
          :loading="loading || infraStore.loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- Network Errors (nodeexporter → netdev) -->
        <TfoChartPanel
          :title="t('monitoring.infra.chart.networkErrors')"
          :subtitle="t('monitoring.infra.chart.networkErrorsSubtitle')"
          icon="carbon:network-3"
          widget-id="INF10024"
          signal="infrastructure"
          :description="t('monitoring.infra.chart.networkErrorsDesc')"
          :option="networkErrorsOption"
          :loading="loading || infraStore.loading"
          unit="errors"
          show-query-bar
          :query-collapsed="true"
        />
    </div>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/infra-components/NetworkGraphs.scss"></style>
