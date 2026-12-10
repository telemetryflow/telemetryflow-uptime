<script setup lang="ts">
// FlaresTrendChart (ALR10014) — flares-over-time, split by lifecycle status.
// Series derived from real flare createdAt timestamps in useFlaresData.
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";
import type { FlareStatus } from "@/api/flares";
import { FLARE_STATUS_COLOR } from "../useFlaresData";

const props = defineProps<{
  series: Record<FlareStatus, [number, number][]>;
  loading?: boolean;
}>();

const { t } = useI18n();

// Default this Operations chart to BAR (bind the chart-type model so
// applyDisplayType does not coerce the bar series to a line).
const chartType = ref<ChartDisplayType>("bar");

const STATUS = computed<Array<{ key: FlareStatus; label: string; color: string; tfql: string }>>(() => [
  { key: "received", label: t("operations.flares.status.received"), color: FLARE_STATUS_COLOR.received, tfql: "FETCH flares AGGREGATE count BY hour WHERE status='received'" },
  { key: "scanned", label: t("operations.flares.status.scanned"), color: FLARE_STATUS_COLOR.scanned, tfql: "FETCH flares AGGREGATE count BY hour WHERE status='scanned'" },
  { key: "quarantined", label: t("operations.flares.status.quarantined"), color: FLARE_STATUS_COLOR.quarantined, tfql: "FETCH flares AGGREGATE count BY hour WHERE status='quarantined'" },
]);

const option = computed<EChartsOption>(() => ({
  // NO custom tooltip: TfoChart injects the global TFO standard.
  tooltip: { trigger: "axis" },
  xAxis: {
    type: "time",
    // Pin to the SERIES' own 24h window (global time-pill default is 15m).
    min: props.series.received[0]?.[0],
    max: props.series.received[props.series.received.length - 1]?.[0],
    axisLine: { lineStyle: { color: "rgba(148,163,184,0.3)" } },
    axisLabel: { color: "#94a3b8", fontSize: 10, formatter: (v: number) => `${String(new Date(v).getHours()).padStart(2, "0")}:00` },
  },
  yAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } }, axisLabel: { color: "#94a3b8", fontSize: 10 } },
  series: STATUS.value.map((s) => ({
    name: s.label,
    type: "bar",
    stack: "total",
    data: props.series[s.key],
    itemStyle: { color: s.color },
    barMaxWidth: 24,
  })),
}));

const queries = computed<QueryRow[]>(() =>
  STATUS.value.map((s) => ({ label: s.label, color: s.color, query: s.tfql, enabled: true })),
);
</script>

<template>
  <TfoChartPanel
    widget-id="ALR10014"
    v-model:chart-type="chartType"
    signal="events"
    icon="chart-bar"
    unit="count"
    :title="t('operations.flares.charts.trend.title')"
    :subtitle="t('operations.flares.charts.trend.subtitle')"
    :description="t('operations.flares.charts.trend.description')"
    :option="option"
    :loading="props.loading"
    show-query-bar
    :query-collapsed="true"
    :queries="queries"
  />
</template>
