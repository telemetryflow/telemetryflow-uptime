<script setup lang="ts">
// IncidentsTrendChart (ALR10005) — incidents-over-time, split by severity.
// Series derived from real incident start timestamps in useIncidentsData.
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";
import type { AlertSeverity } from "@/types";

const props = defineProps<{
  series: Record<AlertSeverity, [number, number][]>;
  loading?: boolean;
}>();

const { t } = useI18n();

// Default this Operations chart to BAR. TfoChartPanel's chart-type model
// defaults to 'line' and applyDisplayType would otherwise coerce the bar series
// back to a line; binding the model keeps it a BarChart (still toggle-able).
const chartType = ref<ChartDisplayType>("bar");

const SEV = computed<Array<{ key: AlertSeverity; label: string; color: string; promql: string }>>(() => [
  { key: "critical", label: t("alerts.severity.critical"), color: "#ef4444", promql: 'count(ALERTS{severity="critical",alertstate="firing"})' },
  { key: "warning", label: t("alerts.severity.warning"), color: "#f59e0b", promql: 'count(ALERTS{severity="warning",alertstate="firing"})' },
  { key: "info", label: t("alerts.severity.info"), color: "#3b82f6", promql: 'count(ALERTS{severity="info",alertstate="firing"})' },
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
    min: props.series.critical[0]?.[0],
    max: props.series.critical[props.series.critical.length - 1]?.[0],
    axisLine: { lineStyle: { color: "rgba(148,163,184,0.3)" } },
    axisLabel: { color: "#94a3b8", fontSize: 10, formatter: (v: number) => `${String(new Date(v).getHours()).padStart(2, "0")}:00` },
  },
  yAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } }, axisLabel: { color: "#94a3b8", fontSize: 10 } },
  series: SEV.value.map((s) => ({
    name: s.label,
    type: "bar",
    stack: "total",
    data: props.series[s.key],
    itemStyle: { color: s.color },
    barMaxWidth: 24,
  })),
}));

const queries = computed<QueryRow[]>(() =>
  SEV.value.map((s) => ({ label: s.label, color: s.color, query: s.promql, enabled: true })),
);
</script>

<template>
  <TfoChartPanel
    widget-id="ALR10005"
    v-model:chart-type="chartType"
    signal="alerts"
    icon="chart-bar"
    unit="count"
    :title="t('operations.incidents.charts.trend.title')"
    :subtitle="t('operations.incidents.charts.trend.subtitle')"
    :description="t('operations.incidents.charts.trend.description')"
    :option="option"
    :loading="props.loading"
    show-query-bar
    :query-collapsed="true"
    :queries="queries"
  />
</template>
