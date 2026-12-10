<script setup lang="ts">
// EventsTypeChart (ALR10008) — event count by lifecycle type. Data derived from
// the real derived event feed in useEventsData.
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
  { label: t("operations.events.type.triggered"), color: "#ef4444", query: 'FETCH alerts AGGREGATE count WHERE event="triggered"', enabled: true },
  { label: t("operations.events.type.acknowledged"), color: "#f59e0b", query: 'FETCH alerts AGGREGATE count WHERE event="acknowledged"', enabled: true },
  { label: t("operations.events.type.silenced"), color: "#8b5cf6", query: 'FETCH alerts AGGREGATE count WHERE event="silenced"', enabled: true },
  { label: t("operations.events.type.resolved"), color: "#22c55e", query: 'FETCH alerts AGGREGATE count WHERE event="resolved"', enabled: true },
]);
</script>

<template>
  <TfoChartPanel
    widget-id="ALR10008"
    v-model:chart-type="chartType"
    signal="alerts"
    icon="chart-bar"
    unit="count"
    :title="t('operations.events.charts.type.title')"
    :subtitle="t('operations.events.charts.type.subtitle')"
    :description="t('operations.events.charts.type.description')"
    :option="option"
    :loading="props.loading"
    show-query-bar
    :query-collapsed="true"
    :queries="queries"
  />
</template>
