<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import { withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  restartsByPod: ChartSeries[];
  oomKilledPods: ChartSeries[];
  podsByQoS: ChartSeries[];
  containerStatus: ChartSeries[];
  loading?: boolean;
}>();

const collapsed = ref(false);
const { t } = useI18n();

const restartsSeries = computed(() => withK8sColors(props.restartsByPod));
const oomSeries = computed(() => withK8sColors(props.oomKilledPods));
const qosSeries = computed(() => withK8sColors(props.podsByQoS));
const statusSeries = computed(() => withK8sColors(props.containerStatus));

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

const restartsOption = computed<EChartsOption>(() => toLineOption(restartsSeries.value));
const oomOption = computed<EChartsOption>(() => toLineOption(oomSeries.value));
const qosOption = computed<EChartsOption>(() => toLineOption(qosSeries.value));
const statusOption = computed<EChartsOption>(() => toLineOption(statusSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.pods.sectionHealth')"
    icon="health-cross"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-error"><span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10109"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.pods.restartsByPod')"
          :subtitle="t('monitoring.kubernetes.pods.restartsByPodSubtitle')"
          :description="t('monitoring.kubernetes.pods.restartsByPod')"
          :option="restartsOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10110"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.pods.oomKilled')"
          :subtitle="t('monitoring.kubernetes.pods.oomKilledSubtitle')"
          :description="t('monitoring.kubernetes.pods.oomKilled')"
          :option="oomOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10111"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.pods.byQos')"
          :subtitle="t('monitoring.kubernetes.pods.byQosSubtitle')"
          :description="t('monitoring.kubernetes.pods.byQos')"
          :option="qosOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10112"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.pods.containerStatus')"
          :subtitle="t('monitoring.kubernetes.pods.containerStatusSubtitle')"
          :description="t('monitoring.kubernetes.pods.containerStatus')"
          :option="statusOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/pods-components/HealthSection.scss"></style>
