<script setup lang="ts">
// AlertsTrendChart — alerts-over-time area chart, split by severity. Own component
// per the page-decomposition standard. Uses TfoChartPanel with a query bar.
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { EChartsOption } from "echarts";
import type { AlertSeverity } from "@/types";

const props = defineProps<{
  series: Record<AlertSeverity, [number, number][]>;
}>();

const { t } = useI18n();

// Default to BAR (stacked by severity). The series below switch to type:'bar'
// + stack:'total' when the chart-type model is 'bar'.
const chartType = ref<ChartDisplayType>("bar");
const collapsed = ref(false);

const SEV = computed<Array<{ key: AlertSeverity; label: string; color: string }>>(() => [
  { key: "critical", label: t("alerts.severity.critical"), color: "#ef4444" },
  { key: "warning", label: t("alerts.severity.warning"), color: "#f59e0b" },
  { key: "info", label: t("alerts.severity.info"), color: "#3b82f6" },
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
    // Pin to the SERIES' own 24h window: TfoChart otherwise pins min/max to
    // the global time-pill window (15m default) — a 24h bucketed series gets
    // almost entirely clipped past axis max → blank chart.
    min: props.series.critical[0]?.[0],
    max: props.series.critical[props.series.critical.length - 1]?.[0],
    axisLine: { lineStyle: { color: "rgba(148,163,184,0.3)" } },
    axisLabel: { color: "#94a3b8", fontSize: 10, formatter: (v: number) => `${String(new Date(v).getHours()).padStart(2, "0")}:00` },
  },
  yAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } }, axisLabel: { color: "#94a3b8", fontSize: 10 } },
  series: SEV.value.map((s) => ({
    name: s.label,
    type: chartType.value === "bar" ? "bar" : "line",
    stack: chartType.value === "bar" ? "total" : undefined,
    smooth: true,
    showSymbol: false,
    data: props.series[s.key],
    lineStyle: { width: 2, color: s.color },
    itemStyle: { color: s.color },
    areaStyle: chartType.value === "area" ? { opacity: 0.15, color: s.color } : undefined,
  })),
}));

const queries = computed<QueryRow[]>(() =>
  SEV.value.map((s) => ({
    label: s.label,
    color: s.color,
    query: `FETCH alerts AGGREGATE count BY hour WHERE severity="${s.key}"`,
    enabled: true,
  })),
);
</script>

<template>
    <TfoChartPanel
      v-model:chart-type="chartType"
      :title="t('alerts.trend.title')"
      icon="chart-bar"
      :subtitle="t('alerts.trend.subtitle')"
      :option="option"
      unit="count"
      show-query-bar
      :query-collapsed="true"
      widget-id="ALR10001"
      signal="alerts"
      :description="t('alerts.trend.description')"
      :queries="queries"
    />
</template>
