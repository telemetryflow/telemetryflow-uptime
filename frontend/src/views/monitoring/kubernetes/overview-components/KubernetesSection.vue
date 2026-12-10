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

// ─── K8S10010–K8S10013 series computeds ───────────────────────────────────────

const podsQoSSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("Guaranteed", 11, 1, mockTimeOpts.value),
      generateChartSeries("Burstable", 59, 3, mockTimeOpts.value),
      generateChartSeries("BestEffort", 45, 2, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.podsQoSData);
});
const podsStatusReasonSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("Running", 100, 5, mockTimeOpts.value),
      generateChartSeries("Pending", 5, 1, mockTimeOpts.value),
      generateChartSeries("Succeeded", 8, 1, mockTimeOpts.value),
      generateChartSeries("Failed", 2, 0.5, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.podsStatusReason);
});
const oomEventsSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("production", 2, 0.5, mockTimeOpts.value),
      generateChartSeries("staging", 1, 0.3, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.oomEventsByNamespace ?? []);
});
const containerRestartsSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("app-server", 3, 0.5, mockTimeOpts.value),
      generateChartSeries("worker", 1, 0.3, mockTimeOpts.value),
      generateChartSeries("redis", 0.5, 0.1, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.containerRestarts);
});

// ─── EChartsOption computeds ──────────────────────────────────────────────────

const podsQoSOption = computed<EChartsOption>(() => toLineOption(podsQoSSeries.value));
const podsStatusReasonOption = computed<EChartsOption>(() => toLineOption(podsStatusReasonSeries.value));
const oomEventsOption = computed<EChartsOption>(() => toLineOption(oomEventsSeries.value));
const containerRestartsOption = computed<EChartsOption>(() => toLineOption(containerRestartsSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.overview.sectionKubernetes')"
    icon="kubernetes"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-info">
        <span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.graphs') }}
      </span>
    </template>

    <!-- Pods QoS and Status: K8S10184, K8S10185 -->
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10184"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.overview.podsQos')"
          :subtitle="t('monitoring.kubernetes.overview.podsQosSubtitle')"
          :description="t('monitoring.kubernetes.overview.podsQos')"
          :option="podsQoSOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10185"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.overview.podsStatusReason')"
          :subtitle="t('monitoring.kubernetes.overview.podsStatusReasonSubtitle')"
          :description="t('monitoring.kubernetes.overview.podsStatusReason')"
          :option="podsStatusReasonOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>

      <!-- OOM Events and Container Restarts: K8S10186, K8S10187 -->
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10186"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.overview.oomByNamespace')"
          :subtitle="t('monitoring.kubernetes.overview.oomByNamespaceSubtitle')"
          :description="t('monitoring.kubernetes.overview.oomByNamespace')"
          :option="oomEventsOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10187"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.overview.restartsByNamespace')"
          :subtitle="t('monitoring.kubernetes.overview.restartsByNamespaceSubtitle')"
          :description="t('monitoring.kubernetes.overview.restartsByNamespace')"
          :option="containerRestartsOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/overview-components/KubernetesSection.scss"></style>
