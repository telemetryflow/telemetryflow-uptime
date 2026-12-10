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

// ─── K8S10014–K8S10017 series computeds ───────────────────────────────────────

const networkByDeviceSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("eth0", 500, 50, mockTimeOpts.value),
      generateChartSeries("cni0", 300, 30, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.networkByDevice);
});
const packetsDroppedSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("eth0", 0.5, 0.1, mockTimeOpts.value),
      generateChartSeries("cni0", 0.2, 0.05, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.networkPacketsDropped);
});
const networkByNsSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("production", 200, 20, mockTimeOpts.value),
      generateChartSeries("kube-system", 80, 10, mockTimeOpts.value),
      generateChartSeries("monitoring", 120, 15, mockTimeOpts.value),
      generateChartSeries("default", 50, 8, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.networkByNamespace);
});
const networkByInstSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("node-1", 350, 30, mockTimeOpts.value),
      generateChartSeries("node-2", 280, 25, mockTimeOpts.value),
      generateChartSeries("node-3", 320, 28, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.networkByInstance);
});

// ─── EChartsOption computeds ──────────────────────────────────────────────────

const networkByDeviceOption = computed<EChartsOption>(() => toLineOption(networkByDeviceSeries.value));
const packetsDroppedOption = computed<EChartsOption>(() => toLineOption(packetsDroppedSeries.value));
const networkByNsOption = computed<EChartsOption>(() => toLineOption(networkByNsSeries.value));
const networkByInstOption = computed<EChartsOption>(() => toLineOption(networkByInstSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.overview.sectionNetwork')"
    icon="network-wired"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-warning">
        <span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.graphs') }}
      </span>
    </template>

    <!-- Global Network: K8S10188, K8S10189 -->
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10188"
          signal="metrics"
          icon="chart-line"
          unit="MB/s"
          :title="t('monitoring.kubernetes.overview.netUtilByDevice')"
          :subtitle="t('monitoring.kubernetes.overview.netUtilByDeviceSubtitle')"
          :description="t('monitoring.kubernetes.overview.netUtilByDevice')"
          :option="networkByDeviceOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10189"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.overview.netSaturation')"
          :subtitle="t('monitoring.kubernetes.overview.netSaturationSubtitle')"
          :description="t('monitoring.kubernetes.overview.netSaturation')"
          :option="packetsDroppedOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>

      <!-- Network by Namespace/Instance: K8S10190, K8S10191 -->
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10190"
          signal="metrics"
          icon="chart-line"
          unit="MB/s"
          :title="t('monitoring.kubernetes.overview.netRecvByNamespace')"
          :subtitle="t('monitoring.kubernetes.overview.netRecvByNamespaceSubtitle')"
          :description="t('monitoring.kubernetes.overview.netRecvByNamespace')"
          :option="networkByNsOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10191"
          signal="metrics"
          icon="chart-line"
          unit="MB/s"
          :title="t('monitoring.kubernetes.overview.netRecvByInstance')"
          :subtitle="t('monitoring.kubernetes.overview.netRecvByInstanceSubtitle')"
          :description="t('monitoring.kubernetes.overview.netRecvByInstance')"
          :option="networkByInstOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/overview-components/NetworkSection.scss"></style>
