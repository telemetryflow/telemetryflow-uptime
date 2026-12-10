// Canonical K8S detail-drawer trend-chart option builder.
//
// Mirrors the reference standard set by Agent Details "Resource Usage Trends"
// (AGT10013 buildLineOption in AgentDetailsCharts.vue): a time-axis line+area
// chart with smooth lines, circle symbols, per-series brand colours, a soft
// area gradient (`${color}40` → `${color}05`) and series-focus emphasis.
//
// CRITICAL: the returned option sets NO `grid`, `legend`, `dataZoom` or
// `tooltip` — TfoChart injects the standard bottom stack + themed, timezone
// aware tooltip and derives the y-axis formatter from the panel `unit`.
import type { EChartsOption } from "echarts";
import { SERIES_COLORS } from "@/platform/charts/chart-colors";

export interface K8sTrendSeries {
  name: string;
  data: Array<[number, number]>;
  color?: string;
}

/**
 * Build a line/area trend option matching the AGT10013 reference. Empty input
 * yields `{ series: [] }` so the panel renders a clean zero-state (no
 * fabrication). connectNulls is on per the TFO sparse-series standard.
 */
export function buildK8sTrendOption(
  series?: K8sTrendSeries[],
): EChartsOption {
  if (!series?.length) return { series: [] };
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    series: series.map((s, i) => {
      const color = s.color ?? (SERIES_COLORS[i % SERIES_COLORS.length] as string);
      return {
        name: s.name,
        type: "line" as const,
        data: s.data,
        smooth: true,
        showSymbol: true,
        symbol: "circle",
        symbolSize: 5,
        connectNulls: true,
        emphasis: { focus: "series", itemStyle: { borderWidth: 2, borderColor: "#fff" } },
        lineStyle: { width: 2, color },
        itemStyle: { color },
        areaStyle: {
          opacity: 0.85,
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${color}40` },
              { offset: 1, color: `${color}05` },
            ],
          },
        },
      };
    }),
  };
}
