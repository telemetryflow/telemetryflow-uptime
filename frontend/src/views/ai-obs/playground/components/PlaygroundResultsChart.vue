<script setup lang="ts">
/**
 * PlaygroundResultsChart — latency (ms) and cost (USD) by model, grouped bar.
 * ONE TfoSectionCard + ONE TfoChartPanel (LLM10029). Dual y-axes: latency left,
 * cost right. Only successful runs are plotted.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoEmptyState } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import { SERIES_COLORS } from "@/utils/chartColors";
import type { PlaygroundModelResult } from "@/api/ai-obs-playground";

const { t } = useI18n();

const props = defineProps<{
  results: PlaygroundModelResult[];
  loading?: boolean;
}>();

const ok = computed(() => props.results.filter((r) => r.status === "success"));
const hasData = computed(() => ok.value.length > 0);

const option = computed<EChartsOption>(() => {
  const labels = ok.value.map((r) => r.modelId || r.providerName);
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: { type: "category", data: labels, axisLabel: { interval: 0, rotate: 20 } },
    yAxis: [
      { type: "value", name: t("aiObsPlayground.charts.latencyAxis") },
      { type: "value", name: t("aiObsPlayground.charts.costAxis") },
    ],
    series: [
      {
        name: t("aiObsPlayground.charts.latencySeries"),
        type: "bar",
        yAxisIndex: 0,
        itemStyle: { color: SERIES_COLORS[0] },
        data: ok.value.map((r) => r.latencyMs),
      },
      {
        name: t("aiObsPlayground.charts.costSeries"),
        type: "bar",
        yAxisIndex: 1,
        itemStyle: { color: SERIES_COLORS[2] },
        data: ok.value.map((r) => Number(r.costEstimate.toFixed(6))),
      },
    ],
  };
});
</script>

<template>
  <TfoSectionCard :title="t('aiObsPlayground.sections.chart')" icon="carbon:chart-bar">
    <TfoChartPanel
      widget-id="LLM10029"
      chart-type="bar"
      signal="metrics"
      icon="chart-bar"
      unit=""
      :title="t('aiObsPlayground.charts.title')"
      :subtitle="t('aiObsPlayground.charts.subtitle')"
      :description="t('aiObsPlayground.charts.description')"
      :option="option"
      :loading="props.loading"
      show-query-bar
      :query-collapsed="true"
    />
  </TfoSectionCard>
</template>
