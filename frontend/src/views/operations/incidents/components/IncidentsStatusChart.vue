<script setup lang="ts">
// IncidentsStatusChart (ALR10006) — incident status breakdown (firing /
// acknowledged / resolved). Data derived from real status counts.
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  data: Array<{ name: string; value: number; color: string }>;
  loading?: boolean;
}>();

const { t } = useI18n();

// Default this Operations chart to BAR (bind the chart-type model so
// applyDisplayType does not coerce the bar series to a line).
const chartType = ref<ChartDisplayType>("bar");

const option = computed<EChartsOption>(() => ({
  // NO custom tooltip — TfoChart supplies the standard item tooltip
  // (title + Value/rows in the TFO key:value layout with dashed divider).
  tooltip: { trigger: "item" },
  xAxis: {
    type: "category",
    data: props.data.map((d) => d.name),
    axisLine: { lineStyle: { color: "rgba(148,163,184,0.3)" } },
    axisLabel: { color: "#94a3b8", fontSize: 10 },
  },
  yAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } }, axisLabel: { color: "#94a3b8", fontSize: 10 } },
  series: [
    {
      type: "bar",
      barMaxWidth: 48,
      data: props.data.map((d) => ({ value: d.value, itemStyle: { color: d.color, borderRadius: [4, 4, 0, 0] } })),
    },
  ],
}));

const queries = computed<QueryRow[]>(() => [
  { label: t("operations.incidents.stats.firing"), color: "#ef4444", query: 'count(ALERTS{alertstate="firing"})', enabled: true },
  { label: t("operations.incidents.stats.acknowledged"), color: "#f59e0b", query: 'count(ALERTS{alertstate="acknowledged"})', enabled: true },
  { label: t("operations.incidents.stats.resolved"), color: "#22c55e", query: 'count(ALERTS{alertstate="resolved"})', enabled: true },
]);
</script>

<template>
  <TfoChartPanel
    widget-id="ALR10006"
    v-model:chart-type="chartType"
    signal="alerts"
    icon="chart-bar"
    unit="count"
    :title="t('operations.incidents.charts.status.title')"
    :subtitle="t('operations.incidents.charts.status.subtitle')"
    :description="t('operations.incidents.charts.status.description')"
    :option="option"
    :loading="props.loading"
    show-query-bar
    :query-collapsed="true"
    :queries="queries"
  />
</template>
