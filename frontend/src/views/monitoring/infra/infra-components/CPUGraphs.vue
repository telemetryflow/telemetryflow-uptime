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

/** Group raw metric records into a Map<metricName, [ts, value][]> */
function groupRecords(records: any[]): Map<string, [number, number][]> {
  const grouped = new Map<string, [number, number][]>();
  for (const r of records) {
    const ts =
      typeof r.timestamp === "string"
        ? new Date(r.timestamp + "Z").getTime()
        : r.timestamp;
    if (!grouped.has(r.metric_name)) grouped.set(r.metric_name, []);
    grouped.get(r.metric_name)!.push([ts, r.value]);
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

// All-VMs non-filtered mode: fetch metrics for each visible VM (re-fetches when time range changes)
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

/**
 * Build override series for a CPU metric.
 *
 * - filtered + mock  → one series from snapshot
 * - filtered + real  → one series from ClickHouse metric records
 * - all (any mode)   → N series from store snapshots; always returns data
 */
function buildSeries(
  color: string,
  metricName: string,
  snapshot: (vm: InfraVirtualMachine) => number,
  jitter = 0.15,
): ChartSeries[] | undefined {
  if (isFiltered.value && props.vm) {
    const label = `${props.vm.name} (${props.vm.id.slice(0, 8)})`;
    if (config.useMock) {
      const base = snapshot(props.vm);
      return [{ ...generateChartSeries(label, base, base * jitter, mockTimeOpts.value), color }];
    }
    const pts = realMetrics.value.get(metricName) ?? [];
    return [{ name: label, data: pts, color }];
  }
  const vms = infraStore.filteredVMs.slice(0, 10);
  if (vms.length === 0) return undefined;
  if (config.useMock) {
    return vms.map((vm, i) => ({
      ...generateChartSeries(
        `${vm.name} (${vm.id.slice(0, 8)})`,
        snapshot(vm),
        snapshot(vm) * jitter,
        mockTimeOpts.value,
      ),
      color: VM_COLORS[i % VM_COLORS.length],
    }));
  }
  // Real: return ClickHouse time-series from store
  return vms.map((vm, i) => {
    const vmMetrics = allVMsMetrics.value.get(vm.id);
    const pts = vmMetrics?.get(metricName) ?? [];
    return {
      name: `${vm.name} (${vm.id.slice(0, 8)})`,
      data: pts,
      color: VM_COLORS[i % VM_COLORS.length],
    };
  });
}

// ─── Series computeds ─────────────────────────────────────────────────────────

/** cpu.usage (%) × cores → vCPU, ceil to 2 decimal places */
function toVCPU(usagePct: number, cores: number): number {
  return Math.ceil(((usagePct * cores) / 100) * 100) / 100;
}

const cpuSeries = computed((): ChartSeries[] | undefined => {
  if (isFiltered.value && props.vm) {
    const label = `${props.vm.name} (${props.vm.id.slice(0, 8)})`;
    if (config.useMock) {
      const base = toVCPU(props.vm.cpu.usage, props.vm.cpu.cores);
      return [
        { ...generateChartSeries(label, base, base * 0.15, mockTimeOpts.value), color: "#3b82f6" },
      ];
    }
    const cores = props.vm.cpu.cores;
    const pts = (realMetrics.value.get("cpu.usage") ?? []).map(
      ([ts, v]) =>
        [ts, Math.ceil(((v * cores) / 100) * 100) / 100] as [number, number],
    );
    return [{ name: label, data: pts, color: "#3b82f6" }];
  }
  const vms = infraStore.filteredVMs.slice(0, 10);
  if (vms.length === 0) return undefined;
  if (config.useMock) {
    return vms.map((vm, i) => ({
      ...generateChartSeries(
        `${vm.name} (${vm.id.slice(0, 8)})`,
        toVCPU(vm.cpu.usage, vm.cpu.cores),
        toVCPU(vm.cpu.usage, vm.cpu.cores) * 0.15,
        mockTimeOpts.value,
      ),
      color: VM_COLORS[i % VM_COLORS.length],
    }));
  }
  // Real: build vCPU series from ClickHouse data
  return vms.map((vm, i) => {
    const vmMetrics = allVMsMetrics.value.get(vm.id);
    const cores = vm.cpu.cores;
    const pts = (vmMetrics?.get("cpu.usage") ?? []).map(
      ([ts, v]) =>
        [ts, Math.ceil(((v * cores) / 100) * 100) / 100] as [number, number],
    );
    return {
      name: `${vm.name} (${vm.id.slice(0, 8)})`,
      data: pts,
      color: VM_COLORS[i % VM_COLORS.length],
    };
  });
});

const cpuUtilSeries = computed(() =>
  buildSeries("#6366f1", "cpu.usage", (vm) => vm.cpu.usage, 0.1),
);

function buildLineOption(series?: ChartSeries[]): EChartsOption {
  if (!series?.length) return { series: [] };
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    series: series.map((s) => ({
      name: s.name,
      type: "line",
      data: s.data,
      color: s.color,
      lineStyle: { width: 2 },
      areaStyle: { opacity: 0.08 },
    })),
  };
}

const cpuOption = computed((): EChartsOption => buildLineOption(cpuSeries.value ?? []));
const cpuUtilOption = computed((): EChartsOption => buildLineOption(cpuUtilSeries.value ?? []));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.infra.section.cpuMetrics')"
    icon="carbon:chip"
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
        <span class="badge-number">2</span> {{ t('monitoring.infra.section.graphs') }}
      </span>
    </template>

    <!-- Graphs -->
    <div class="graphs-grid">
        <!-- VM CPU Usage -->
        <TfoChartPanel
          :title="t('monitoring.infra.chart.vmCpuUsage')"
          :subtitle="t('monitoring.infra.chart.vmCpuUsageSubtitle')"
          icon="carbon:chip"
          widget-id="INF10013"
          signal="infrastructure"
          unit="vCPU"
          :description="t('monitoring.infra.chart.vmCpuUsageDesc')"
          :option="cpuOption"
          :loading="loading || infraStore.loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- VM CPU Utilization -->
        <TfoChartPanel
          :title="t('monitoring.infra.chart.vmCpuUtilization')"
          :subtitle="t('monitoring.infra.chart.vmCpuUtilizationSubtitle')"
          icon="carbon:chip"
          widget-id="INF10014"
          signal="infrastructure"
          unit="%"
          :description="t('monitoring.infra.chart.vmCpuUtilizationDesc')"
          :option="cpuUtilOption"
          :loading="loading || infraStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
    </div>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/infra-components/CPUGraphs.scss"></style>
