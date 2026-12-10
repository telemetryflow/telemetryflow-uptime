<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import { withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  diskPressure: ChartSeries[];
  memoryPressure: ChartSeries[];
  pidPressure: ChartSeries[];
  networkUnavailable: ChartSeries[];
}>();

const collapsed = ref(false);
const { t } = useI18n();

const diskPressureSeries = computed(() => withK8sColors(props.diskPressure));
const memoryPressureSeries = computed(() =>
  withK8sColors(props.memoryPressure),
);
const pidPressureSeries = computed(() => withK8sColors(props.pidPressure));
const networkUnavailableSeries = computed(() =>
  withK8sColors(props.networkUnavailable),
);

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

const diskPressureOption = computed<EChartsOption>(() => toLineOption(diskPressureSeries.value));
const memoryPressureOption = computed<EChartsOption>(() => toLineOption(memoryPressureSeries.value));
const pidPressureOption = computed<EChartsOption>(() => toLineOption(pidPressureSeries.value));
const networkUnavailableOption = computed<EChartsOption>(() => toLineOption(networkUnavailableSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.nodes.sectionConditions')"
    icon="warning-alt"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-warning"><span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10197"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.nodes.diskPressure')"
          :subtitle="t('monitoring.kubernetes.nodes.diskPressureSubtitle')"
          :description="t('monitoring.kubernetes.nodes.diskPressure')"
          :option="diskPressureOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10198"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.nodes.memPressure')"
          :subtitle="t('monitoring.kubernetes.nodes.memPressureSubtitle')"
          :description="t('monitoring.kubernetes.nodes.memPressure')"
          :option="memoryPressureOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10199"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.nodes.pidPressure')"
          :subtitle="t('monitoring.kubernetes.nodes.pidPressureSubtitle')"
          :description="t('monitoring.kubernetes.nodes.pidPressure')"
          :option="pidPressureOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10200"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.nodes.netUnavailable')"
          :subtitle="t('monitoring.kubernetes.nodes.netUnavailableSubtitle')"
          :description="t('monitoring.kubernetes.nodes.netUnavailable')"
          :option="networkUnavailableOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/nodes-components/ConditionsSection.scss"></style>
