<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
/**
 * SinTrendCharts — shared 4-up mini trend-chart block for the Service
 * Intelligence detail panels (Service Detail + SLO/SLA). Renders exactly ONE
 * TfoSectionCard containing a 2×2 grid of AGT10013-style MINI TfoChartPanels
 * (height 240, with the mandatory collapsed query bar). Each chart's ECharts
 * option is built from real
 * [tsMs, value][] series via the AGT10013 buildLineOption reference (smooth
 * line, circle symbols, soft area gradient, series-focus emphasis — no
 * grid/legend/dataZoom/tooltip so TfoChart injects the standard TFO stack).
 */
import { computed } from "vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import { TfoSectionCard } from "@/platform";
import { SERIES_COLORS } from "@/platform/charts/chart-colors";
import type { EChartsOption } from "echarts";

export interface SinTrendChartConfig {
  widgetId: string;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  unit: string;
  seriesName: string;
  data: [number, number][];
  color?: string;
}

const props = defineProps<{
  sectionTitle: string;
  sectionIcon: string;
  charts: SinTrendChartConfig[];
  loading?: boolean;
}>();

const collapsed = defineModel<boolean>("collapsed", { default: false });

const axisLineStyle = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };

function hhmm(v: number): string {
  const d = new Date(v);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * AGT10013 MINI line/area option. Sets NO grid/legend/dataZoom/tooltip — TfoChart
 * injects the standard themed, timezone-aware tooltip and derives the y-axis
 * formatter from the panel `unit`.
 */
function buildLineOption(
  name: string,
  data: [number, number][],
  color?: string,
): EChartsOption {
  if (!data.length) return { series: [] };
  const c = color ?? (SERIES_COLORS[0] as string);
  return {
    xAxis: {
      type: "time",
      axisLine: axisLineStyle,
      axisLabel: { ...axisLabelStyle, formatter: (v: number) => hhmm(v) },
    },
    yAxis: {
      type: "value",
      splitLine: splitLineStyle,
      axisLabel: axisLabelStyle,
    },
    series: [
      {
        name,
        type: "line",
        data,
        smooth: true,
        showSymbol: true,
        symbol: "circle",
        symbolSize: 5,
        emphasis: {
          focus: "series",
          itemStyle: { borderWidth: 2, borderColor: "#fff" },
        },
        lineStyle: { width: 2, color: c },
        itemStyle: { color: c },
        areaStyle: {
          opacity: 0.85,
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${c}40` },
              { offset: 1, color: `${c}05` },
            ],
          },
        },
      },
    ],
  };
}

const options = computed<EChartsOption[]>(() =>
  props.charts.map((chart) =>
    buildLineOption(chart.seriesName, chart.data, chart.color),
  ),
);
</script>

<template>
  <TfoSectionCard
    :title="sectionTitle"
    :icon="sectionIcon"
    v-model:collapsed="collapsed"
  >
    <div class="grid grid--2">
      <TfoChartPanel
        v-for="(chart, i) in charts"
        :key="chart.widgetId"
        :widget-id="chart.widgetId"
        signal="metrics"
        :icon="chart.icon"
        :unit="chart.unit"
        :title="chart.title"
        :subtitle="chart.subtitle"
        :description="chart.description"
        :option="options[i]"
        :height="CHART_HEIGHT_MINI"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>
