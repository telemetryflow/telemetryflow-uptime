<script setup lang="ts">
// FlaresStatusChart (ALR10015) — flare status breakdown (received / scanned /
// quarantined). Data derived from real status counts.
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";
import { FLARE_STATUS_COLOR } from "../useFlaresData";

const props = defineProps<{
  data: Array<{ name: string; value: number; color: string }>;
  loading?: boolean;
}>();

const { t } = useI18n();

// Default this Operations chart to BAR (bind the chart-type model so
// applyDisplayType does not coerce the bar series to a line).
const chartType = ref<ChartDisplayType>("bar");

const option = computed<EChartsOption>(() => ({
  // NO custom tooltip — TfoChart supplies the standard item tooltip.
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
  { label: t("operations.flares.status.received"), color: FLARE_STATUS_COLOR.received, query: "FETCH flares AGGREGATE count WHERE status='received'", enabled: true },
  { label: t("operations.flares.status.scanned"), color: FLARE_STATUS_COLOR.scanned, query: "FETCH flares AGGREGATE count WHERE status='scanned'", enabled: true },
  { label: t("operations.flares.status.quarantined"), color: FLARE_STATUS_COLOR.quarantined, query: "FETCH flares AGGREGATE count WHERE status='quarantined'", enabled: true },
]);
</script>

<template>
  <TfoChartPanel
    widget-id="ALR10015"
    v-model:chart-type="chartType"
    signal="events"
    icon="chart-bar"
    unit="count"
    :title="t('operations.flares.charts.status.title')"
    :subtitle="t('operations.flares.charts.status.subtitle')"
    :description="t('operations.flares.charts.status.description')"
    :option="option"
    :loading="props.loading"
    show-query-bar
    :query-collapsed="true"
    :queries="queries"
  />
</template>
