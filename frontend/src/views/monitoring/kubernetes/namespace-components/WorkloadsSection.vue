<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TfoIcon, TfoChartPanel } from '@/platform';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import { withK8sColors } from '@/utils';
import type { ChartSeries } from '@/types/dashboard';
import type { EChartsOption } from 'echarts';

const props = defineProps<{
  deploymentsByNamespace: ChartSeries[];
  servicesByNamespace: ChartSeries[];
  ingressByNamespace: ChartSeries[];
}>();

const collapsed = ref(false);
const { t } = useI18n();

const deploymentsSeries = computed(() => withK8sColors(props.deploymentsByNamespace));
const servicesSeries = computed(() => withK8sColors(props.servicesByNamespace));
const ingressSeries = computed(() => withK8sColors(props.ingressByNamespace));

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

const deploymentsOption = computed<EChartsOption>(() => toLineOption(deploymentsSeries.value));
const servicesOption = computed<EChartsOption>(() => toLineOption(servicesSeries.value));
const ingressOption = computed<EChartsOption>(() => toLineOption(ingressSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.namespace.sectionWorkloads')"
    icon="application"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-info"><span class="badge-number">3</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>

    <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10128"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.namespace.deploysByNs')"
          :subtitle="t('monitoring.kubernetes.namespace.deploysByNsSubtitle')"
          :description="t('monitoring.kubernetes.namespace.deploysByNs')"
          :option="deploymentsOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10129"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.namespace.svcByNs')"
          :subtitle="t('monitoring.kubernetes.namespace.svcByNsSubtitle')"
          :description="t('monitoring.kubernetes.namespace.svcByNs')"
          :option="servicesOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10130"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.namespace.ingByNs')"
          :subtitle="t('monitoring.kubernetes.namespace.ingByNsSubtitle')"
          :description="t('monitoring.kubernetes.namespace.ingByNs')"
          :option="ingressOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/namespace-components/WorkloadsSection.scss"></style>
