<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import { withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  cacheHitsMisses: ChartSeries[];
  durationP99: ChartSeries[];
  errorRate: ChartSeries[];
  loading?: boolean;
}>();

const collapsed = ref(false);
const { t } = useI18n();

const cacheHitsMissesSeries = computed(() => withK8sColors(props.cacheHitsMisses));
const durationP99Series = computed(() => withK8sColors(props.durationP99));
const errorRateSeries = computed(() => withK8sColors(props.errorRate));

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

const cacheHitsMissesOption = computed<EChartsOption>(() => toLineOption(cacheHitsMissesSeries.value));
const durationP99Option = computed<EChartsOption>(() => toLineOption(durationP99Series.value));
const errorRateOption = computed<EChartsOption>(() => toLineOption(errorRateSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.coredns.sectionCache')"
    icon="data-backup"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-warning"><span class="badge-number">3</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10156"
          signal="metrics"
          icon="chart-line"
          unit="%"
          :title="t('monitoring.kubernetes.coredns.cacheHitsMisses')"
          :subtitle="t('monitoring.kubernetes.coredns.cacheHitsMissesSubtitle')"
          :description="t('monitoring.kubernetes.coredns.cacheHitsMisses')"
          :option="cacheHitsMissesOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10157"
          signal="metrics"
          icon="chart-line"
          unit="ms"
          :title="t('monitoring.kubernetes.coredns.durationP99')"
          :subtitle="t('monitoring.kubernetes.coredns.durationP99Subtitle')"
          :description="t('monitoring.kubernetes.coredns.durationP99')"
          :option="durationP99Option"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
      <TfoChartPanel
        widget-id="K8S10158"
        signal="metrics"
        icon="chart-line"
        unit="%"
        :title="t('monitoring.kubernetes.coredns.errorRate')"
        :subtitle="t('monitoring.kubernetes.coredns.errorRateSubtitle')"
        :description="t('monitoring.kubernetes.coredns.errorRate')"
        :option="errorRateOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/coredns-components/CacheSection.scss"></style>
