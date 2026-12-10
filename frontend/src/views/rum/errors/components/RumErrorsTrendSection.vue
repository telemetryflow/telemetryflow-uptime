<script setup lang="ts">
/**
 * RumErrorsTrendSection — JS errors over time (RUM10010). ONE TfoSectionCard with
 * a single full-width bar TfoChartPanel, driven by real /timeseries buckets.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoEmptyState } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { RumTimeseriesBucket } from "@/api/rum";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();

const props = defineProps<{
  buckets: RumTimeseriesBucket[];
  loading?: boolean;
}>();

const hasData = computed(() => props.buckets.length > 0);

const trendOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
  xAxis: { type: "time" },
  yAxis: { type: "value", minInterval: 1 },
  series: [
    {
      name: t("rum.errors.charts.trend.series"),
      type: "bar",
      itemStyle: { color: SERIES_COLORS[4 % SERIES_COLORS.length] },
      data: props.buckets.map((b) => [b.ts, b.errorCount]),
    },
  ],
}));
</script>

<template>
  <TfoSectionCard :title="t('rum.errors.sections.trend')" icon="carbon:warning-alt">
    <TfoChartPanel
      widget-id="RUM10010"
      signal="rum"
      icon="warning-alt"
      unit="count"
      :title="t('rum.errors.charts.trend.title')"
      :subtitle="t('rum.errors.charts.trend.subtitle')"
      :description="t('rum.errors.charts.trend.description')"
      :option="trendOption"
      :loading="props.loading"
      show-query-bar
      :query-collapsed="true"
    />
  </TfoSectionCard>
</template>
