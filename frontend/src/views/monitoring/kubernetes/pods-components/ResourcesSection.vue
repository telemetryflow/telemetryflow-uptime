<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import { withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  cpuUsageByPod: ChartSeries[];
  memoryUsageByPod: ChartSeries[];
  cpuThrottled: ChartSeries[];
  memoryWorkingSet: ChartSeries[];
  loading?: boolean;
}>();

const collapsed = ref(false);
const { t } = useI18n();

const cpuSeries = computed(() => withK8sColors(props.cpuUsageByPod));
const memorySeries = computed(() => withK8sColors(props.memoryUsageByPod));
const throttledSeries = computed(() => withK8sColors(props.cpuThrottled));
const workingSetSeries = computed(() => withK8sColors(props.memoryWorkingSet));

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

const cpuOption = computed<EChartsOption>(() => toLineOption(cpuSeries.value));
const memoryOption = computed<EChartsOption>(() => toLineOption(memorySeries.value));
const throttledOption = computed<EChartsOption>(() => toLineOption(throttledSeries.value));
const workingSetOption = computed<EChartsOption>(() => toLineOption(workingSetSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.pods.sectionResources')"
    icon="meter"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-success"><span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10113"
          signal="metrics"
          icon="chart-line"
          unit="mC"
          :title="t('monitoring.kubernetes.pods.cpuUsage')"
          :subtitle="t('monitoring.kubernetes.pods.cpuUsageSubtitle')"
          :description="t('monitoring.kubernetes.pods.cpuUsage')"
          :option="cpuOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10114"
          signal="metrics"
          icon="chart-line"
          unit="MiB"
          :title="t('monitoring.kubernetes.pods.memUsage')"
          :subtitle="t('monitoring.kubernetes.pods.memUsageSubtitle')"
          :description="t('monitoring.kubernetes.pods.memUsage')"
          :option="memoryOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10115"
          signal="metrics"
          icon="chart-line"
          unit="s"
          :title="t('monitoring.kubernetes.pods.cpuThrottled')"
          :subtitle="t('monitoring.kubernetes.pods.cpuThrottledSubtitle')"
          :description="t('monitoring.kubernetes.pods.cpuThrottled')"
          :option="throttledOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10116"
          signal="metrics"
          icon="chart-line"
          unit="MiB"
          :title="t('monitoring.kubernetes.pods.memWorkingSet')"
          :subtitle="t('monitoring.kubernetes.pods.memWorkingSetSubtitle')"
          :description="t('monitoring.kubernetes.pods.memWorkingSet')"
          :option="workingSetOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/pods-components/ResourcesSection.scss"></style>
