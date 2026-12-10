<script setup lang="ts">
/**
 * TraceHeatmap.vue — TRC10006
 *
 * Self-contained heatmap: trace density by latency bucket over time. Two
 * overlaid series — Latency (blue) and Errors (red) — each with its own
 * vertical visualMap (grid.right: 150 reserves room for both). `legendSeries`
 * is legend-only (data: []) and drives the TfoChartPanel series-query bar.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { storeToRefs } from "pinia";
import { TfoChartPanel } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import type { EChartsOption } from "echarts";
import type { ChartSeries } from "@/utils/telemetry";
import type { HeatmapOverride } from "../useTracesData";
import {
  tfoTooltipContainer,
  tfoTooltipHtml,
} from "@/platform/utils/tfoEChartsTooltip";

const { t } = useI18n();
const layoutStore = useLayoutStore();
const { resolvedTheme } = storeToRefs(layoutStore);

const props = defineProps<{
  heatmapOverride: HeatmapOverride;
  legendSeries: ChartSeries[];
}>();

const heatmapOption = computed<EChartsOption>(() => {
  const isDark = resolvedTheme.value === "dark";
  const all = props.heatmapOverride.data;
  const maxVal = props.heatmapOverride.maxValue || 1;
  // Split into two groups: Latency (blue) and Errors (red)
  const latencyData = all
    .filter((d) => !d.isError)
    .map((d) => [d.xIndex ?? d.x, d.yIndex ?? d.y, d.value]);
  const errorData = all
    .filter((d) => d.isError)
    .map((d) => [d.xIndex ?? d.x, d.yIndex ?? d.y, d.value]);

  return {
    grid: { left: 15, right: 150, top: 20, bottom: 60, containLabel: true },
    xAxis: { type: "category", data: props.heatmapOverride.xCategories },
    yAxis: { type: "category", data: props.heatmapOverride.yCategories },
    legend: {
      bottom: 0,
      left: "center",
      textStyle: { fontSize: 11, color: isDark ? "#ffffff" : "#111827", padding: [0, 0, 0, -2] },
      itemWidth: 13,
      itemHeight: 13,
      data: [
        { name: "Latency", itemStyle: { color: "#2563eb" } },
        { name: "Errors", itemStyle: { color: "#dc2626" } },
      ],
    },
    tooltip: {
      trigger: "item",
      ...tfoTooltipContainer(),
      confine: true,
      formatter: (p: any) => {
        const ts = props.heatmapOverride.xTimestamps?.[p.value[0]];
        let dt: string;
        if (ts) {
          const d = new Date(ts);
          const pad = (n: number) => String(n).padStart(2, "0");
          dt = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        } else {
          dt = String(props.heatmapOverride.xCategories[p.value[0]] ?? p.value[0]);
        }
        const yCat = props.heatmapOverride.yCategories[p.value[1]] ?? p.value[1];
        return tfoTooltipHtml({
          title: p.seriesName,
          subtitle: dt,
          rows: [
            { label: t("telemetry.traces.heatmap.bucket"), value: String(yCat) },
            { label: t("telemetry.traces.heatmap.count"), value: String(p.value[2]) },
          ],
        });
      },
    },
    visualMap: [
      {
        min: 0,
        max: maxVal,
        show: true,
        orient: "vertical",
        right: 60,
        top: "center",
        calculable: true,
        seriesIndex: 0,
        inRange: { color: ["#1e40af", "#2563eb", "#3b82f6", "#93c5fd"] },
        textStyle: { color: "#94a3b8", fontSize: 10 },
        text: [t("telemetry.traces.heatmap.high"), t("telemetry.traces.heatmap.low")],
      },
      {
        min: 0,
        max: maxVal,
        show: true,
        orient: "vertical",
        right: 10,
        top: "center",
        calculable: true,
        seriesIndex: 1,
        inRange: { color: ["#991b1b", "#dc2626", "#ef4444", "#fca5a5"] },
        textStyle: { color: "#94a3b8", fontSize: 10 },
        text: [t("telemetry.traces.heatmap.high"), t("telemetry.traces.heatmap.low")],
      },
    ],
    series: [
      {
        name: "Latency",
        type: "heatmap" as const,
        data: latencyData,
        itemStyle: { color: "#2563eb" },
      },
      {
        name: "Errors",
        type: "heatmap" as const,
        data: errorData,
        itemStyle: { color: "#dc2626" },
      },
    ],
  };
});

const queries = computed(() =>
  props.legendSeries.map((s) => ({
    label: s.name,
    color: s.color || "#3b82f6",
    query: `FETCH traces heatmap AGGREGATE count BY latency_bucket WHERE type="${s.name}"`,
    enabled: true,
  })),
);
</script>

<template>
  <TfoChartPanel
    :title="t('telemetry.traces.heatmap.title')"
    icon="heat-map"
    :subtitle="t('telemetry.traces.heatmap.subtitle')"
    :option="heatmapOption"
    :show-type-toggle="false"
    unit="count"
    widget-id="TRC10006"
    signal="traces"
    :description="t('telemetry.traces.heatmap.description')"
    show-query-bar
    :query-collapsed="true"
    :queries="queries"
  />
</template>
