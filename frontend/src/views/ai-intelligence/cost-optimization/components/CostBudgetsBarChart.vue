<script setup lang="ts">
// CostBudgetsBarChart — budgeted amount vs current spend per budget (grouped BarChart).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";
import type { EChartsOption } from "echarts";
import type { CostBudget } from "@/types/ai-intelligence";

const props = defineProps<{ budgets: CostBudget[]; loading?: boolean }>();
const { t } = useI18n();

const rows = computed(() => props.budgets.slice(0, 12));

const option = computed<EChartsOption>(() => {
  const list = rows.value;
  if (!list.length) return {};
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: {
      type: "category",
      data: list.map((b) => b.name),
      axisLabel: { color: "#94a3b8", interval: 0, rotate: list.length > 6 ? 30 : 0 },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: "#94a3b8", formatter: (v: number) => `$${v.toLocaleString("en-US")}` },
    },
    series: [
      {
        name: t("aiIntelligence.cost.budgets.chart.budgeted"),
        type: "bar",
        barMaxWidth: 28,
        data: list.map((b) => Math.round(b.amount)),
        itemStyle: { color: "#3b82f6", borderRadius: [4, 4, 0, 0] },
      },
      {
        name: t("aiIntelligence.cost.budgets.chart.actual"),
        type: "bar",
        barMaxWidth: 28,
        data: list.map((b) => ({
          value: Math.round(b.currentSpend),
          itemStyle: {
            color: b.currentSpend > b.amount ? "#ef4444" : "#10b981",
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
    widget-id="CST10006"
    signal="metrics"
    icon="chart-bar"
    unit="USD"
    chart-type="bar"
    :show-type-toggle="false"
    :title="t('aiIntelligence.cost.budgets.chart.title')"
    :subtitle="t('aiIntelligence.cost.budgets.chart.subtitle')"
    :description="t('aiIntelligence.cost.budgets.chart.description')"
    :option="option"
    :loading="loading"
    show-query-bar
    :query-collapsed="true"
  />
</template>
