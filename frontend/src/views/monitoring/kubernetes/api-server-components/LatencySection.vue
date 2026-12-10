<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import { withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  latencyByVerb: ChartSeries[];
  latencyByInstance: ChartSeries[];
  workQueue: ChartSeries[];
  loading?: boolean;
}>();

const collapsed = ref(false);
const { t } = useI18n();

const latencyByVerbSeries = computed(() => withK8sColors(props.latencyByVerb));
const latencyByInstanceSeries = computed(() => withK8sColors(props.latencyByInstance));
const workQueueSeries = computed(() => withK8sColors(props.workQueue));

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

const latencyByVerbOption = computed<EChartsOption>(() => toLineOption(latencyByVerbSeries.value));
const latencyByInstanceOption = computed<EChartsOption>(() => toLineOption(latencyByInstanceSeries.value));
const workQueueOption = computed<EChartsOption>(() => toLineOption(workQueueSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.apiServer.sectionLatency')"
    icon="timer"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-warning"><span class="badge-number">3</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>

    <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10166"
          signal="metrics"
          icon="chart-line"
          unit="ms"
          :title="t('monitoring.kubernetes.apiServer.latByVerb')"
          :subtitle="t('monitoring.kubernetes.apiServer.latByVerbSubtitle')"
          :description="t('monitoring.kubernetes.apiServer.latByVerb')"
          :option="latencyByVerbOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10167"
          signal="metrics"
          icon="chart-line"
          unit="ms"
          :title="t('monitoring.kubernetes.apiServer.latByInstance')"
          :subtitle="t('monitoring.kubernetes.apiServer.latByInstanceSubtitle')"
          :description="t('monitoring.kubernetes.apiServer.latByInstance')"
          :option="latencyByInstanceOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
      <TfoChartPanel
        widget-id="K8S10168"
        signal="metrics"
        icon="chart-line"
        :title="t('monitoring.kubernetes.apiServer.workQueue')"
        :subtitle="t('monitoring.kubernetes.apiServer.workQueueSubtitle')"
        :description="t('monitoring.kubernetes.apiServer.workQueue')"
        :option="workQueueOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/api-server-components/LatencySection.scss"></style>
