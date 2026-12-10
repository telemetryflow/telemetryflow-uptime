<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import { useAppStore, useKubernetesStore } from "@/store";
import { withK8sColors } from "@/utils";
import config from "@/config";
import { generateChartSeries } from "@/utils/telemetry";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const appStore = useAppStore();
const k8sStore = useKubernetesStore();
const { t } = useI18n();
const collapsed = ref(false);
const mockTimeOpts = computed(() => ({
  start: appStore.globalTimeRange.start,
  end: appStore.globalTimeRange.end,
}));

function toLineOption(series: ChartSeries[]): EChartsOption {
  return {
    xAxis: { type: 'time' },
    yAxis: { type: 'value' },
    series: series.map((s) => ({
      type: 'line' as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
      smooth: true,
    })),
  };
}

// ─── K8S10002–K8S10009 series computeds ───────────────────────────────────────

const clusterCpuSeries = computed(() => {
  if (config.useMock) {
    return [generateChartSeries("CPU %", 34.8, 5, mockTimeOpts.value)];
  }
  return withK8sColors(k8sStore.clusterCpuUtilization);
});
const clusterMemorySeries = computed(() => {
  if (config.useMock) {
    return [generateChartSeries("Memory %", 62.5, 4, mockTimeOpts.value)];
  }
  return withK8sColors(k8sStore.clusterMemoryUtilization);
});
const cpuByNsSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("production", 1.2, 0.2, mockTimeOpts.value),
      generateChartSeries("kube-system", 0.8, 0.1, mockTimeOpts.value),
      generateChartSeries("monitoring", 0.5, 0.1, mockTimeOpts.value),
      generateChartSeries("default", 0.3, 0.05, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.cpuByNamespace);
});
const memByNsSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("production", 4096, 200, mockTimeOpts.value),
      generateChartSeries("kube-system", 2048, 100, mockTimeOpts.value),
      generateChartSeries("monitoring", 1536, 80, mockTimeOpts.value),
      generateChartSeries("default", 512, 30, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.memoryByNamespace);
});
const cpuByInstSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("node-1", 45, 5, mockTimeOpts.value),
      generateChartSeries("node-2", 38, 4, mockTimeOpts.value),
      generateChartSeries("node-3", 52, 6, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.cpuByInstance);
});
const memByInstSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("node-1", 68, 5, mockTimeOpts.value),
      generateChartSeries("node-2", 55, 4, mockTimeOpts.value),
      generateChartSeries("node-3", 72, 5, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.memoryByInstance);
});
const cpuThrottNsSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("production", 0.05, 0.01, mockTimeOpts.value),
      generateChartSeries("staging", 0.02, 0.005, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.cpuThrottledByNamespace ?? []);
});
const cpuThrottInstSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("node-1", 0.03, 0.005, mockTimeOpts.value),
      generateChartSeries("node-2", 0.01, 0.003, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.cpuThrottledByInstance ?? []);
});

// ─── EChartsOption computeds ──────────────────────────────────────────────────

const clusterCpuOption = computed<EChartsOption>(() => toLineOption(clusterCpuSeries.value));
const clusterMemoryOption = computed<EChartsOption>(() => toLineOption(clusterMemorySeries.value));
const cpuByNsOption = computed<EChartsOption>(() => toLineOption(cpuByNsSeries.value));
const memByNsOption = computed<EChartsOption>(() => toLineOption(memByNsSeries.value));
const cpuByInstOption = computed<EChartsOption>(() => toLineOption(cpuByInstSeries.value));
const memByInstOption = computed<EChartsOption>(() => toLineOption(memByInstSeries.value));
const cpuThrottNsOption = computed<EChartsOption>(() => toLineOption(cpuThrottNsSeries.value));
const cpuThrottInstOption = computed<EChartsOption>(() => toLineOption(cpuThrottInstSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.overview.sectionResources')"
    icon="meter"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-success">
        <span class="badge-number">8</span> {{ t('monitoring.kubernetes.shared.graphs') }}
      </span>
    </template>

    <!-- Cluster Utilization: K8S10169, K8S10170 -->
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10169"
          signal="metrics"
          icon="chart-line"
          unit="%"
          :title="t('monitoring.kubernetes.overview.clusterCpuUtil')"
          :subtitle="t('monitoring.kubernetes.overview.clusterCpuUtilSubtitle')"
          :description="t('monitoring.kubernetes.overview.clusterCpuUtil')"
          :option="clusterCpuOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10170"
          signal="metrics"
          icon="chart-line"
          unit="%"
          :title="t('monitoring.kubernetes.overview.clusterMemUtil')"
          :subtitle="t('monitoring.kubernetes.overview.clusterMemUtilSubtitle')"
          :description="t('monitoring.kubernetes.overview.clusterMemUtil')"
          :option="clusterMemoryOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>

      <!-- By Namespace: K8S10171, K8S10172 -->
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10171"
          signal="metrics"
          icon="chart-line"
          unit="%"
          :title="t('monitoring.kubernetes.overview.cpuByNamespace')"
          :subtitle="t('monitoring.kubernetes.overview.cpuByNamespaceSubtitle')"
          :description="t('monitoring.kubernetes.overview.cpuByNamespace')"
          :option="cpuByNsOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10172"
          signal="metrics"
          icon="chart-line"
          unit="%"
          :title="t('monitoring.kubernetes.overview.memByNamespace')"
          :subtitle="t('monitoring.kubernetes.overview.memByNamespaceSubtitle')"
          :description="t('monitoring.kubernetes.overview.memByNamespace')"
          :option="memByNsOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>

      <!-- By Instance: K8S10173, K8S10174 -->
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10173"
          signal="metrics"
          icon="chart-line"
          unit="%"
          :title="t('monitoring.kubernetes.overview.cpuByInstance')"
          :subtitle="t('monitoring.kubernetes.overview.cpuByInstanceSubtitle')"
          :description="t('monitoring.kubernetes.overview.cpuByInstance')"
          :option="cpuByInstOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10174"
          signal="metrics"
          icon="chart-line"
          unit="%"
          :title="t('monitoring.kubernetes.overview.memByInstance')"
          :subtitle="t('monitoring.kubernetes.overview.memByInstanceSubtitle')"
          :description="t('monitoring.kubernetes.overview.memByInstance')"
          :option="memByInstOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>

      <!-- CPU Throttled: K8S10175, K8S10176 -->
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10175"
          signal="metrics"
          icon="chart-line"
          unit="s"
          :title="t('monitoring.kubernetes.overview.cpuThrottledNs')"
          :subtitle="t('monitoring.kubernetes.overview.cpuThrottledNsSubtitle')"
          :description="t('monitoring.kubernetes.overview.cpuThrottledNs')"
          :option="cpuThrottNsOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10176"
          signal="metrics"
          icon="chart-line"
          unit="cores"
          :title="t('monitoring.kubernetes.overview.cpuThrottledInst')"
          :subtitle="t('monitoring.kubernetes.overview.cpuThrottledInstSubtitle')"
          :description="t('monitoring.kubernetes.overview.cpuThrottledInst')"
          :option="cpuThrottInstOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/overview-components/ResourcesSection.scss"></style>
