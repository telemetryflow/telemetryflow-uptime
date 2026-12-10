// Chart-option + series helpers shared across cache overview/detail composables.
import type { EChartsOption } from "echarts";
import type { MetricSeries } from "./cacheEngine";

export type Point = [number, number];

export function toPoints(series?: MetricSeries[]): Point[] {
  if (!series) return [];
  return series.map((s) => [new Date(s.timestamp).getTime(), s.avg]);
}

export function latestOf(points: Point[]): number {
  return points.length ? points[points.length - 1][1] : 0;
}

/** Sum multiple aligned series index-by-index (used to aggregate across instances). */
export function sumSeries(all: Point[][]): Point[] {
  if (!all.length) return [];
  const base = all[0];
  return base.map((pt, i) => {
    let total = 0;
    for (const s of all) total += s[i]?.[1] ?? 0;
    return [pt[0], total] as Point;
  });
}

/**
 * Build a TFO-standard timeseries option. Deliberately DOES NOT set `grid`,
 * `legend`, `dataZoom` or `tooltip`: those are supplied by `TfoChart` as the
 * global standard (bottom-anchored legend + bottom zoom slider below the x-axis,
 * grid reserving room for both, and the datetime axis tooltip). Overriding them
 * here would move the legend to the top and clobber the zoom slider. Unit is
 * applied via the panel's `unit` prop (human y-axis + tooltip suffix), so the
 * `_unit` param is intentionally unused.
 */
export function timeseriesOption(
  series: Array<{ name: string; data: Point[]; area?: boolean; color?: string }>,
  _unit = "",
): EChartsOption {
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    series: series.map((s) => ({
      name: s.name,
      type: "line",
      data: s.data,
      smooth: true,
      showSymbol: false,
      ...(s.color ? { itemStyle: { color: s.color }, lineStyle: { color: s.color } } : {}),
      ...(s.area ? { areaStyle: { opacity: 0.14 } } : {}),
    })),
  };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

export function formatCompact(value: number): string {
  if (Math.abs(value) >= 1e9) return `${(value / 1e9).toFixed(1)}B`;
  if (Math.abs(value) >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
  if (Math.abs(value) >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
  return String(Math.round(value));
}
