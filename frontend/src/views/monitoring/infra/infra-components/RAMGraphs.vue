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

function buildSeries(
  color: string,
  metricName: string,
  snapshot: (vm: InfraVirtualMachine) => number,
  jitter = 0.05,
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

const memorySeries = computed(() =>
  buildSeries("#06b6d4", "memory.used", (vm) => vm.memory.used, 0.05),
);

const memoryUtilSeries = computed(() =>
  buildSeries(
    "#14b8a6",
    "memory.usedPercent",
    (vm) => vm.memory.usedPercent,
    0.08,
  ),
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

const memoryOption = computed((): EChartsOption => buildLineOption(memorySeries.value ?? []));
const memoryUtilOption = computed((): EChartsOption => buildLineOption(memoryUtilSeries.value ?? []));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.infra.section.memoryMetrics')"
    icon="ph:memory-fill"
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
        <!-- VM Memory Usage -->
        <TfoChartPanel
          :title="t('monitoring.infra.chart.vmMemoryUsage')"
          :subtitle="t('monitoring.infra.chart.vmMemoryUsageSubtitle')"
          icon="ph:memory-fill"
          widget-id="INF10015"
          signal="infrastructure"
          unit="GB"
          :description="t('monitoring.infra.chart.vmMemoryUsageDesc')"
          :option="memoryOption"
          :loading="loading || infraStore.loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- VM Memory Utilization -->
        <TfoChartPanel
          :title="t('monitoring.infra.chart.vmMemoryUtilization')"
          :subtitle="t('monitoring.infra.chart.vmMemoryUtilizationSubtitle')"
          icon="ph:memory-fill"
          widget-id="INF10016"
          signal="infrastructure"
          unit="%"
          :description="t('monitoring.infra.chart.vmMemoryUtilizationDesc')"
          :option="memoryUtilOption"
          :loading="loading || infraStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
    </div>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/infra-components/RAMGraphs.scss"></style>
