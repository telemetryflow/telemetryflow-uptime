<script setup lang="ts">
/**
 * RumErrorsSection — JS errors over time (RUM10005). ONE TfoSectionCard with a
 * single full-width TfoChartPanel (bar series).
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

const errorsOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
  xAxis: { type: "time" },
  yAxis: { type: "value", minInterval: 1 },
  series: [
    {
      name: t("rum.charts.errors.series"),
      type: "bar",
      itemStyle: { color: SERIES_COLORS[4 % SERIES_COLORS.length] },
      data: props.buckets.map((b) => [b.ts, b.errorCount]),
    },
  ],
}));
</script>

<template>
  <TfoSectionCard :title="t('rum.sections.errors')" icon="carbon:warning-alt">
    <TfoChartPanel
      widget-id="RUM10005"
      signal="rum"
      icon="chart-bar"
      unit="count"
      chart-type="bar"
      :title="t('rum.charts.errors.title')"
      :subtitle="t('rum.charts.errors.subtitle')"
      :description="t('rum.charts.errors.description')"
      :option="errorsOption"
      :loading="props.loading"
      show-query-bar
      :query-collapsed="true"
    />
  </TfoSectionCard>
</template>
