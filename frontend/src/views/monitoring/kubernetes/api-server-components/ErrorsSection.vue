<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import { withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  errorsByInstance: ChartSeries[];
  errorsByVerb: ChartSeries[];
  loading?: boolean;
}>();

const collapsed = ref(false);
const { t } = useI18n();

const errorsByInstanceSeries = computed(() => withK8sColors(props.errorsByInstance));
const errorsByVerbSeries = computed(() => withK8sColors(props.errorsByVerb));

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

const errorsByInstanceOption = computed<EChartsOption>(() => toLineOption(errorsByInstanceSeries.value));
const errorsByVerbOption = computed<EChartsOption>(() => toLineOption(errorsByVerbSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.apiServer.sectionErrors')"
    icon="error"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-error"><span class="badge-number">2</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>

    <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10161"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.apiServer.errByInstance')"
          :subtitle="t('monitoring.kubernetes.apiServer.errByInstanceSubtitle')"
          :description="t('monitoring.kubernetes.apiServer.errByInstance')"
          :option="errorsByInstanceOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10162"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.apiServer.errByVerb')"
          :subtitle="t('monitoring.kubernetes.apiServer.errByVerbSubtitle')"
          :description="t('monitoring.kubernetes.apiServer.errByVerb')"
          :option="errorsByVerbOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/api-server-components/ErrorsSection.scss"></style>
