<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import { withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  requestsByCode: ChartSeries[];
  requestsByVerb: ChartSeries[];
  requestsStacked: ChartSeries[];
  loading?: boolean;
}>();

const collapsed = ref(false);
const { t } = useI18n();

const requestsByCodeSeries = computed(() => withK8sColors(props.requestsByCode));
const requestsByVerbSeries = computed(() => withK8sColors(props.requestsByVerb));
const requestsStackedSeries = computed(() => withK8sColors(props.requestsStacked));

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

// Stacked-area variant for the "Requests Stacked" panel (matches its title).
function toStackedAreaOption(series: ChartSeries[]): EChartsOption {
  return {
    xAxis: { type: 'time' },
    yAxis: { type: 'value' },
    series: series.map((s) => ({
      type: 'line' as const,
      name: s.name,
      data: s.data,
      stack: 'total',
      areaStyle: {},
      itemStyle: s.color ? { color: s.color } : undefined,
      smooth: true,
    })),
  };
}

const requestsByCodeOption = computed<EChartsOption>(() => toLineOption(requestsByCodeSeries.value));
const requestsByVerbOption = computed<EChartsOption>(() => toLineOption(requestsByVerbSeries.value));
const requestsStackedOption = computed<EChartsOption>(() => toStackedAreaOption(requestsStackedSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.apiServer.sectionRequests')"
    icon="chart-line"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-primary"><span class="badge-number">3</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>

    <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10163"
          signal="metrics"
          icon="chart-line"
          unit="req/s"
          :title="t('monitoring.kubernetes.apiServer.reqByCode')"
          :subtitle="t('monitoring.kubernetes.apiServer.reqByCodeSubtitle')"
          :description="t('monitoring.kubernetes.apiServer.reqByCode')"
          :option="requestsByCodeOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10164"
          signal="metrics"
          icon="chart-line"
          unit="req/s"
          :title="t('monitoring.kubernetes.apiServer.reqByVerb')"
          :subtitle="t('monitoring.kubernetes.apiServer.reqByVerbSubtitle')"
          :description="t('monitoring.kubernetes.apiServer.reqByVerb')"
          :option="requestsByVerbOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
      <TfoChartPanel
        widget-id="K8S10165"
        signal="metrics"
        icon="chart-line"
        unit="req/s"
        :title="t('monitoring.kubernetes.apiServer.reqStacked')"
        :subtitle="t('monitoring.kubernetes.apiServer.reqStackedSubtitle')"
        :description="t('monitoring.kubernetes.apiServer.reqStacked')"
        :option="requestsStackedOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/api-server-components/RequestsSection.scss"></style>
