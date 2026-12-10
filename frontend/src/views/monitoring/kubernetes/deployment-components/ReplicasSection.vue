<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoChartPanel } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  desiredReplicas: ChartSeries[];
  availableReplicas: ChartSeries[];
  unavailableReplicas: ChartSeries[];
  updatedReplicas: ChartSeries[];
}>();

const collapsed = ref(false);
const { t } = useI18n();

const desiredSeries = computed(() => withK8sColors(props.desiredReplicas));
const availableSeries = computed(() => withK8sColors(props.availableReplicas));
const unavailableSeries = computed(() => withK8sColors(props.unavailableReplicas));
const updatedSeries = computed(() => withK8sColors(props.updatedReplicas));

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

const desiredOption = computed<EChartsOption>(() => toLineOption(desiredSeries.value));
const availableOption = computed<EChartsOption>(() => toLineOption(availableSeries.value));
const unavailableOption = computed<EChartsOption>(() => toLineOption(unavailableSeries.value));
const updatedOption = computed<EChartsOption>(() => toLineOption(updatedSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.deployment.sectionReplicas')"
    icon="replicate"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-primary"><span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>

    <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10104"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.deployment.desiredVsAvail')"
          :subtitle="t('monitoring.kubernetes.deployment.desiredVsAvailSubtitle')"
          :description="t('monitoring.kubernetes.deployment.desiredVsAvail')"
          :option="desiredOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10105"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.deployment.availReplicas')"
          :subtitle="t('monitoring.kubernetes.deployment.availReplicasSubtitle')"
          :description="t('monitoring.kubernetes.deployment.availReplicas')"
          :option="availableOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10106"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.deployment.unavailReplicas')"
          :subtitle="t('monitoring.kubernetes.deployment.unavailReplicasSubtitle')"
          :description="t('monitoring.kubernetes.deployment.unavailReplicas')"
          :option="unavailableOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10107"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.deployment.updatedReplicas')"
          :subtitle="t('monitoring.kubernetes.deployment.updatedReplicasSubtitle')"
          :description="t('monitoring.kubernetes.deployment.updatedReplicas')"
          :option="updatedOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/deployment-components/ReplicasSection.scss"></style>
