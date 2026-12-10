<script setup lang="ts">
// EventsTrendChart (ALR10007) — alert lifecycle events over time, stacked by
// type. Series derived from the real derived event feed in useEventsData.
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";
import type { EventType } from "../useEventsData";

const props = defineProps<{
  series: Record<EventType, [number, number][]>;
  loading?: boolean;
}>();

const { t } = useI18n();

// Default this Operations chart to BAR (bind the chart-type model so
// applyDisplayType does not coerce the bar series to a line).
const chartType = ref<ChartDisplayType>("bar");

const TYPES = computed<Array<{ key: EventType; label: string; color: string; query: string }>>(() => [
  { key: "triggered", label: t("operations.events.type.triggered"), color: "#ef4444", query: 'FETCH alerts AGGREGATE count BY hour WHERE event="triggered"' },
  { key: "acknowledged", label: t("operations.events.type.acknowledged"), color: "#f59e0b", query: 'FETCH alerts AGGREGATE count BY hour WHERE event="acknowledged"' },
  { key: "silenced", label: t("operations.events.type.silenced"), color: "#8b5cf6", query: 'FETCH alerts AGGREGATE count BY hour WHERE event="silenced"' },
  { key: "resolved", label: t("operations.events.type.resolved"), color: "#22c55e", query: 'FETCH alerts AGGREGATE count BY hour WHERE event="resolved"' },
]);

const option = computed<EChartsOption>(() => ({
  // NO custom tooltip: TfoChart injects the global TFO standard
  // (bold yyyy-mm-dd hh:mm:ss header + dashed divider + key:value rows,
  // timezone-aware) when the caller provides trigger:'axis' without a
  // formatter. The old hand-rolled formatter showed only 'HH:00' headers
  // and non-standard rows.
  tooltip: { trigger: "axis" },
  xAxis: {
    type: "time",
    // Pin to the SERIES' own 24h window (global time-pill default is 15m —
    // a 24h series would be clipped blank otherwise).
    min: props.series.triggered[0]?.[0],
    max: props.series.triggered[props.series.triggered.length - 1]?.[0],
    axisLine: { lineStyle: { color: "rgba(148,163,184,0.3)" } },
    axisLabel: { color: "#94a3b8", fontSize: 10, formatter: (v: number) => `${String(new Date(v).getHours()).padStart(2, "0")}:00` },
  },
  yAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } }, axisLabel: { color: "#94a3b8", fontSize: 10 } },
  series: TYPES.value.map((s) => ({
    name: s.label,
    type: "bar",
    stack: "total",
    data: props.series[s.key],
    itemStyle: { color: s.color },
    barMaxWidth: 24,
  })),
}));

const queries = computed<QueryRow[]>(() =>
  TYPES.value.map((s) => ({ label: s.label, color: s.color, query: s.query, enabled: true })),
);
</script>

<template>
  <TfoChartPanel
    widget-id="ALR10007"
    v-model:chart-type="chartType"
    signal="alerts"
    icon="chart-bar"
    unit="count"
    :title="t('operations.events.charts.trend.title')"
    :subtitle="t('operations.events.charts.trend.subtitle')"
    :description="t('operations.events.charts.trend.description')"
    :option="option"
    :loading="props.loading"
    show-query-bar
    :query-collapsed="true"
    :queries="queries"
  />
</template>
