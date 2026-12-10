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

// ─── K8S10053–K8S10058 series computeds ───────────────────────────────────────

const hpaCurrentDesiredSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("Current", 3, 0.5, mockTimeOpts.value),
      generateChartSeries("Desired", 3, 0.5, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.hpaTimeSeries ?? []);
});
const hpaMinMaxSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("Min", 2, 0, mockTimeOpts.value),
      generateChartSeries("Max", 10, 0, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.hpaMinMaxTimeSeries ?? []);
});
const hpaConditionSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("ScalingActive", 1, 0, mockTimeOpts.value),
      generateChartSeries("AbleToScale", 1, 0, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.hpaConditionTimeSeries ?? []);
});
const pdbDisruptionsSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("Allowed", 1, 0.1, mockTimeOpts.value),
      generateChartSeries("Current", 0, 0, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.pdbTimeSeries ?? []);
});
const pdbHealthySeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("Expected", 3, 0, mockTimeOpts.value),
      generateChartSeries("Current", 3, 0.1, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.pdbTimeSeries ?? []);
});
const memWorkingSetSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries("app-server", 512, 30, mockTimeOpts.value),
      generateChartSeries("worker", 256, 20, mockTimeOpts.value),
      generateChartSeries("redis", 128, 10, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.memoryWorkingSetByPod ?? []);
});

// ─── EChartsOption computeds ──────────────────────────────────────────────────

const hpaCurrentDesiredOption = computed<EChartsOption>(() => toLineOption(hpaCurrentDesiredSeries.value));
const hpaMinMaxOption = computed<EChartsOption>(() => toLineOption(hpaMinMaxSeries.value));
const hpaConditionOption = computed<EChartsOption>(() => toLineOption(hpaConditionSeries.value));
const pdbDisruptionsOption = computed<EChartsOption>(() => toLineOption(pdbDisruptionsSeries.value));
const pdbHealthyOption = computed<EChartsOption>(() => toLineOption(pdbHealthySeries.value));
const memWorkingSetOption = computed<EChartsOption>(() => toLineOption(memWorkingSetSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.overview.sectionScaling')"
    icon="auto-scroll"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-warning">
        <span class="badge-number">6</span> {{ t('monitoring.kubernetes.shared.graphs') }}
      </span>
    </template>

    <!-- HPA Replicas: K8S10177, K8S10178 -->
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10177"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.overview.hpaCurrentDesired')"
          :subtitle="t('monitoring.kubernetes.overview.hpaCurrentDesiredSubtitle')"
          :description="t('monitoring.kubernetes.overview.hpaCurrentDesired')"
          :option="hpaCurrentDesiredOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10178"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.overview.hpaMinMax')"
          :subtitle="t('monitoring.kubernetes.overview.hpaMinMaxSubtitle')"
          :description="t('monitoring.kubernetes.overview.hpaMinMax')"
          :option="hpaMinMaxOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>

      <!-- HPA Conditions and PDB Disruptions: K8S10179, K8S10180 -->
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10179"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.overview.hpaConditions')"
          :subtitle="t('monitoring.kubernetes.overview.hpaConditionsSubtitle')"
          :description="t('monitoring.kubernetes.overview.hpaConditions')"
          :option="hpaConditionOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10180"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.overview.pdbDisruptions')"
          :subtitle="t('monitoring.kubernetes.overview.pdbDisruptionsSubtitle')"
          :description="t('monitoring.kubernetes.overview.pdbDisruptions')"
          :option="pdbDisruptionsOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>

      <!-- PDB Healthy Pods and Memory Working Set: K8S10181, K8S10182 -->
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10181"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.overview.pdbHealthy')"
          :subtitle="t('monitoring.kubernetes.overview.pdbHealthySubtitle')"
          :description="t('monitoring.kubernetes.overview.pdbHealthy')"
          :option="pdbHealthyOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10182"
          signal="metrics"
          icon="chart-line"
          unit="MiB"
          :title="t('monitoring.kubernetes.overview.memWorkingSet')"
          :subtitle="t('monitoring.kubernetes.overview.memWorkingSetSubtitle')"
          :description="t('monitoring.kubernetes.overview.memWorkingSet')"
          :option="memWorkingSetOption"
          :loading="k8sStore.loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/overview-components/ScalingSection.scss"></style>
