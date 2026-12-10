<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import TfoChartPanel from '@/platform/components/charts/TfoChartPanel.vue';
import type { EChartsOption } from 'echarts';
import { infrastructureApi } from '@/api';
import { config } from '@/config';
import { generateChartSeries } from '@/utils/telemetry';
import { useInfraStore, useAppStore } from '@/store';
import type { ChartSeries } from '@/types/dashboard';

interface InfraMetrics {
  usedCPU: number;
  totalCPU: number;
  usedMemory: number;
  totalMemory: number;
  usedDisk: number;
  totalDisk: number;
  networkIn: number;
  networkOut: number;
}

/**
 * Scalar props below are retained for backwards-compatibility with overview.vue's
 * template contract. The section now renders real time-series charts (aggregated
 * across VMs) instead of the previous progress-bar gauges, so the scalar
 * utilization values are no longer consumed for rendering — kept to avoid
 * touching the parent. Only the badge props remain in active use (section header).
 */
defineProps<{
  metrics: InfraMetrics; // unused — retained for parent contract
  cpuUtilization: number; // unused — retained for parent contract
  memoryUtilization: number; // unused — retained for parent contract
  diskUtilization: number; // unused — retained for parent contract
  networkTotal: number; // unused — retained for parent contract
  badgeCount: number;
  badgeLabel: string;
  badgeColor: string;
}>();

const emit = defineEmits<{
  (e: 'navigate', page: 'cpu' | 'ram' | 'storage' | 'network'): void;
}>();

const { t } = useI18n();
const infraStore = useInfraStore();
const appStore = useAppStore();
const mockTimeOpts = computed(() => ({
  start: appStore.globalTimeRange.start,
  end: appStore.globalTimeRange.end,
}));

const collapsed = ref(false);

// ─── Real ClickHouse time-series data (all visible VMs) ────────────────────────

const allVMsMetrics = ref<Map<string, Map<string, [number, number][]>>>(new Map());
const loading = ref(false);

// Bumped by the auto-refresh timer to force the metric fetch watcher to re-run.
const refreshTick = ref(0);

/** Group raw metric records into a Map<metricName, [ts, value][]> (sorted). */
function groupRecords(records: any[]): Map<string, [number, number][]> {
  const grouped = new Map<string, [number, number][]>();
  for (const r of records) {
    const ts =
      typeof r.timestamp === 'string'
        ? new Date(r.timestamp + 'Z').getTime()
        : r.timestamp;
    if (!grouped.has(r.metric_name)) grouped.set(r.metric_name, []);
    grouped.get(r.metric_name)!.push([ts, r.value]);
  }
  for (const pts of grouped.values()) pts.sort((a, b) => a[0] - b[0]);
  return grouped;
}

// Fetch metrics for each visible VM (re-fetches on time-range change or refresh tick).
watch(
  () =>
    [
      !config.useMock ? infraStore.filteredVMs.slice(0, 10).map((v) => v.id) : null,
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
        if (r.status === 'fulfilled') map.set(r.value[0], r.value[1]);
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

// Auto-refresh timer follows the global refresh interval.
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

// ─── Aggregation helpers ───────────────────────────────────────────────────────

/**
 * Mean-across-VMs aggregate for one metric name. Collects each VM's real
 * time-series for `metricName`, then averages the values at every distinct
 * timestamp → a single aggregate [ts, value][] line for the overview.
 */
function aggregateMean(metricName: string): [number, number][] {
  const buckets = new Map<number, { sum: number; count: number }>();
  for (const vmMetrics of allVMsMetrics.value.values()) {
    const pts = vmMetrics.get(metricName);
    if (!pts) continue;
    for (const [ts, v] of pts) {
      const b = buckets.get(ts);
      if (b) {
        b.sum += v;
        b.count += 1;
      } else {
        buckets.set(ts, { sum: v, count: 1 });
      }
    }
  }
  return [...buckets.entries()]
    .map(([ts, b]) => [ts, b.sum / b.count] as [number, number])
    .sort((a, b) => a[0] - b[0]);
}

/** Convert a byte-counter series into a KB/s rate series (delta / dt / 1024). */
function computeRate(pts: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 1; i < pts.length; i++) {
    const dt = (pts[i][0] - pts[i - 1][0]) / 1000;
    if (dt <= 0) continue;
    const rate = Math.max(0, (pts[i][1] - pts[i - 1][1]) / dt / 1024);
    out.push([pts[i][0], rate]);
  }
  return out;
}

// Utilization % snapshot averages (for mock fallback base values).
const vmCount = computed(() => infraStore.filteredVMs.slice(0, 10).length);
function snapshotMean(pick: (vm: any) => number): number {
  const vms = infraStore.filteredVMs.slice(0, 10);
  if (vms.length === 0) return 0;
  return vms.reduce((s, vm) => s + pick(vm), 0) / vms.length;
}

// ─── Series computeds ──────────────────────────────────────────────────────────

function utilizationSeries(
  label: string,
  color: string,
  metricName: string,
  snapshotPick: (vm: any) => number,
  jitter: number,
): ChartSeries[] {
  if (config.useMock) {
    if (vmCount.value === 0) return [];
    const base = snapshotMean(snapshotPick);
    return [{ ...generateChartSeries(label, base, base * jitter, mockTimeOpts.value), color }];
  }
  const data = aggregateMean(metricName);
  return data.length ? [{ name: label, data, color }] : [];
}

const cpuSeries = computed(() =>
  utilizationSeries(t('monitoring.infra.overview.series.avgCpuUtilization'), '#6366f1', 'cpu.usage', (vm) => vm.cpu.usage, 0.1),
);
const memorySeries = computed(() =>
  utilizationSeries(
    t('monitoring.infra.overview.series.avgMemoryUtilization'),
    '#06b6d4',
    'memory.usedPercent',
    (vm) => vm.memory.usedPercent,
    0.08,
  ),
);
const diskSeries = computed(() =>
  utilizationSeries(
    t('monitoring.infra.overview.series.avgDiskUtilization'),
    '#f59e0b',
    'disk.usedPercent',
    (vm) => vm.disk.usedPercent,
    0.05,
  ),
);

const networkSeries = computed((): ChartSeries[] => {
  if (config.useMock) {
    if (vmCount.value === 0) return [];
    const baseIn = snapshotMean((vm) => (vm.network?.bytesIn ?? 0) / 1024 / 60);
    const baseOut = snapshotMean((vm) => (vm.network?.bytesOut ?? 0) / 1024 / 60);
    return [
      { ...generateChartSeries(t('monitoring.infra.overview.series.in'), baseIn, baseIn * 0.3, mockTimeOpts.value), color: '#22c55e' },
      { ...generateChartSeries(t('monitoring.infra.overview.series.out'), baseOut, baseOut * 0.25, mockTimeOpts.value), color: '#3b82f6' },
    ];
  }
  const inRate = computeRate(aggregateMean('network.bytesRecv'));
  const outRate = computeRate(aggregateMean('network.bytesSent'));
  const series: ChartSeries[] = [];
  if (inRate.length) series.push({ name: t('monitoring.infra.overview.series.in'), data: inRate, color: '#22c55e' });
  if (outRate.length) series.push({ name: t('monitoring.infra.overview.series.out'), data: outRate, color: '#3b82f6' });
  return series;
});

// ─── Chart option builder (AgentGraphs standard) ───────────────────────────────

const axisLineStyle = { lineStyle: { color: 'rgba(148,163,184,0.3)' } };
const splitLineStyle = { lineStyle: { color: 'rgba(148,163,184,0.1)' } };
const axisLabelStyle = { color: '#94a3b8', fontSize: 10 };

function buildLineOption(series?: ChartSeries[]): EChartsOption {
  if (!series?.length) return { series: [] };
  return {
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'time', axisLine: axisLineStyle, axisLabel: { ...axisLabelStyle } },
    yAxis: { type: 'value', splitLine: splitLineStyle, axisLabel: { ...axisLabelStyle } },
    series: series.map((s) => ({
      name: s.name,
      type: 'line',
      smooth: true,
      showSymbol: true,
      symbol: 'circle',
      symbolSize: 5,
      emphasis: { focus: 'series', itemStyle: { borderWidth: 2, borderColor: '#fff' } },
      data: s.data,
      color: s.color,
      lineStyle: { width: 2 },
      areaStyle: { opacity: 0.08 },
    })),
  };
}

const cpuOption = computed((): EChartsOption => buildLineOption(cpuSeries.value));
const memoryOption = computed((): EChartsOption => buildLineOption(memorySeries.value));
const diskOption = computed((): EChartsOption => buildLineOption(diskSeries.value));
const networkOption = computed((): EChartsOption => buildLineOption(networkSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.infra.overview.resourceUtilization')"
    icon="carbon:dashboard"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span
        class="section-badge"
        :class="`badge-${badgeColor}`"
      ><span class="badge-number">{{ badgeCount }}</span> {{ badgeLabel }}</span>
    </template>

    <div class="graphs-grid">
        <!-- graphId: INF10005 — CPU utilization -->
        <div class="chart-cell">
          <TfoChartPanel
            show-open-details
            :open-details-label="t('monitoring.infra.overview.openCpuDetails')"
            @open-details="emit('navigate', 'cpu')"
            :title="t('monitoring.infra.overview.chart.cpuUtilization')"
            :subtitle="t('monitoring.infra.overview.chart.cpuUtilizationSubtitle')"
            icon="carbon:chip"
            widget-id="INF10005"
            signal="infrastructure"
            :description="t('monitoring.infra.overview.chart.cpuUtilizationDesc')"
            unit="%"
            :option="cpuOption"
            :loading="loading || infraStore.loading"
            show-query-bar
            :query-collapsed="true"
          />
        </div>

        <!-- graphId: INF10006 — Memory utilization -->
        <div class="chart-cell">
          <TfoChartPanel
            show-open-details
            :open-details-label="t('monitoring.infra.overview.openMemoryDetails')"
            @open-details="emit('navigate', 'ram')"
            :title="t('monitoring.infra.overview.chart.memoryUtilization')"
            :subtitle="t('monitoring.infra.overview.chart.memoryUtilizationSubtitle')"
            icon="ph:memory-fill"
            widget-id="INF10006"
            signal="infrastructure"
            :description="t('monitoring.infra.overview.chart.memoryUtilizationDesc')"
            unit="%"
            :option="memoryOption"
            :loading="loading || infraStore.loading"
            show-query-bar
            :query-collapsed="true"
          />
        </div>

        <!-- graphId: INF10007 — Disk utilization -->
        <div class="chart-cell">
          <TfoChartPanel
            show-open-details
            :open-details-label="t('monitoring.infra.overview.openStorageDetails')"
            @open-details="emit('navigate', 'storage')"
            :title="t('monitoring.infra.overview.chart.diskUtilization')"
            :subtitle="t('monitoring.infra.overview.chart.diskUtilizationSubtitle')"
            icon="carbon:data-volume"
            widget-id="INF10007"
            signal="infrastructure"
            :description="t('monitoring.infra.overview.chart.diskUtilizationDesc')"
            unit="%"
            :option="diskOption"
            :loading="loading || infraStore.loading"
            show-query-bar
            :query-collapsed="true"
          />
        </div>

        <!-- graphId: INF10008 — Network throughput -->
        <div class="chart-cell">
          <TfoChartPanel
            show-open-details
            :open-details-label="t('monitoring.infra.overview.openNetworkDetails')"
            @open-details="emit('navigate', 'network')"
            :title="t('monitoring.infra.overview.chart.networkThroughput')"
            :subtitle="t('monitoring.infra.overview.chart.networkThroughputSubtitle')"
            icon="carbon:network-3"
            widget-id="INF10008"
            signal="infrastructure"
            :description="t('monitoring.infra.overview.chart.networkThroughputDesc')"
            unit="KB/s"
            :option="networkOption"
            :loading="loading || infraStore.loading"
            show-query-bar
            :query-collapsed="true"
          />
        </div>
      </div>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/overview-components/ResourcesSection.scss"></style>
