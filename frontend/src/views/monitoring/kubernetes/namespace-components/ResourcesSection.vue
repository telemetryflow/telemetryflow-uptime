<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TfoIcon, TfoChartPanel } from '@/platform';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import { withK8sColors } from '@/utils';
import type { ChartSeries } from '@/types/dashboard';
import type { EChartsOption } from 'echarts';

const props = defineProps<{
  cpuByNamespace: ChartSeries[];
  memoryByNamespace: ChartSeries[];
  podsByNamespace: ChartSeries[];
}>();

const collapsed = ref(false);
const { t } = useI18n();

const cpuSeries = computed(() => withK8sColors(props.cpuByNamespace));
const memorySeries = computed(() => withK8sColors(props.memoryByNamespace));
const podsSeries = computed(() => withK8sColors(props.podsByNamespace));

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
const podsOption = computed<EChartsOption>(() => toLineOption(podsSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.namespace.sectionResources')"
    icon="meter"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-success"><span class="badge-number">3</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>

      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10124"
          signal="metrics"
          icon="chart-line"
          unit="mC"
          :title="t('monitoring.kubernetes.namespace.cpuByNs')"
          :subtitle="t('monitoring.kubernetes.namespace.cpuByNsSubtitle')"
          :description="t('monitoring.kubernetes.namespace.cpuByNs')"
          :option="cpuOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10125"
          signal="metrics"
          icon="chart-line"
          unit="MiB"
          :title="t('monitoring.kubernetes.namespace.memByNs')"
          :subtitle="t('monitoring.kubernetes.namespace.memByNsSubtitle')"
          :description="t('monitoring.kubernetes.namespace.memByNs')"
          :option="memoryOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
      <TfoChartPanel
        widget-id="K8S10126"
        signal="metrics"
        icon="chart-line"
        :title="t('monitoring.kubernetes.namespace.podsByNs')"
        :subtitle="t('monitoring.kubernetes.namespace.podsByNsSubtitle')"
        :description="t('monitoring.kubernetes.namespace.podsByNs')"
        :option="podsOption"
        :loading="false"
        show-query-bar
        :query-collapsed="true"
      />
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/namespace-components/ResourcesSection.scss"></style>
