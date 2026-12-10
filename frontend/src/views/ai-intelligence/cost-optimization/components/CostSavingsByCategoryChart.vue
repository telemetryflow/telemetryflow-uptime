<script setup lang="ts">
// CostSavingsByCategoryChart — estimated monthly savings by category (BarChart).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";
import { SERIES_COLORS } from "@/platform/charts/chart-colors";
import type { EChartsOption } from "echarts";
import type { CostRecommendation } from "@/types/ai-intelligence";

const props = defineProps<{ recommendations: CostRecommendation[]; loading?: boolean }>();
const { t } = useI18n();

const byCategory = computed(() => {
  const map = new Map<string, number>();
  for (const r of props.recommendations) {
    map.set(r.category, (map.get(r.category) ?? 0) + (r.estimatedMonthlySavings ?? 0));
  }
  return Array.from(map.entries()).sort((x, y) => y[1] - x[1]);
});

const option = computed<EChartsOption>(() => {
  const entries = byCategory.value;
  if (!entries.length) return {};
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: {
      type: "category",
      data: entries.map(([c]) => c),
      axisLabel: { color: "#94a3b8", interval: 0, rotate: entries.length > 5 ? 20 : 0 },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: "#94a3b8", formatter: (v: number) => `$${v.toLocaleString("en-US")}` },
    },
    series: [
      {
        type: "bar",
        barMaxWidth: 48,
        data: entries.map(([, v], i) => ({
          value: Math.round(v),
          itemStyle: {
            color: SERIES_COLORS[i % SERIES_COLORS.length],
            borderRadius: [4, 4, 0, 0],
          },
        })),
      },
    ],
  };
});
</script>

<template>
  <TfoChartPanel
    widget-id="CST10007"
    signal="metrics"
    icon="chart-bar"
    unit="USD"
    chart-type="bar"
    :show-type-toggle="false"
    :title="t('aiIntelligence.cost.recommendations.chart.title')"
    :subtitle="t('aiIntelligence.cost.recommendations.chart.subtitle')"
    :description="t('aiIntelligence.cost.recommendations.chart.description')"
    :option="option"
    :loading="loading"
    show-query-bar
    :query-collapsed="true"
  />
</template>
