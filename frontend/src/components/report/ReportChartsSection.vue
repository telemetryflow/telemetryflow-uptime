<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { ReportChartData } from "@/types/report";

interface Props {
  charts: ReportChartData[];
  title?: string;
  sectionType?: string;
  /** Report period end (ISO) — anchors hour-of-day buckets to a real date
   *  so the TFO tooltip header renders a FULL datetime instead of bare
   *  'HH:00' (the x-axis TICKS stay short). */
  periodEnd?: string;
}

const props = withDefaults(defineProps<Props>(), {
  title: "",
  sectionType: "",
  periodEnd: "",
});

const { t } = useI18n();

// Sections that should always render as bar charts.
const barOnlySections = ["alerting", "user_management"];

function defaultType(index: number): "line" | "bar" | "area" {
  if (
    barOnlySections.includes(props.sectionType) ||
    props.charts[index]?.type === "bar"
  )
    return "bar";
  return "area";
}

// Per-chart display type — seeded from section/chart defaults, user toggle overrides.
const chartTypes = ref<Record<number, "line" | "bar" | "area">>(
  Object.fromEntries(props.charts.map((_, i) => [i, defaultType(i)])),
);

// Semantic + palette colors for series.
const BAR_COLORS = [
  "#3b82f6",
  "#f59e0b",
  "#ef4444",
  "#22c55e",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
  "#f97316",
  "#14b8a6",
  "#a855f7",
];

function getSeriesColor(seriesName: string, fallbackIndex: number): string {
  const name = seriesName.toLowerCase();
  if (name === "critical") return "#ef4444";
  if (name === "warning") return "#f59e0b";
  if (name === "info") return "#3b82f6";
  if (name === "resolved") return "#22c55e";
  return BAR_COLORS[fallbackIndex % BAR_COLORS.length];
}

function resolvedColor(chart: ReportChartData, seriesIndex: number): string {
  return (
    chart.series[seriesIndex]?.color ||
    getSeriesColor(chart.series[seriesIndex]?.name || "", seriesIndex)
  );
}

/**
 * Range-aware axis label: the data window decides the precision.
 *   span ≤ 24h  → 'hh:mm'                 (short ticks, no day noise)
 *   span > 24h  → 'yyyy-mm-dd hh:mm'      (day correlation required)
 * Applied to BOTH bar (hourly buckets) and time-series categories. The
 * TFO tooltip header still shows the full label verbatim.
 */
function axisLabelFormat(data: Array<[number, number]> | Array<{ data: [number, number][] }>): (ms: number) => string {
  const p2 = (n: number) => String(n).padStart(2, "0");
  return (ms: number) => {
    const d = new Date(ms);
    const hm = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${hm}`;
  };
}

/** True when the series' first values look like epoch-ms timestamps.
 *  Hour-INDEX bar series (0..23) are NOT timestamps — formatting them as
 *  dates produced '1970-01-01' headers that broke period correlation. */
function isEpochSeries(data: unknown[]): boolean {
  const first = data[0];
  if (Array.isArray(first) && first.length >= 2) {
    const ts = Number(first[0]);
    return Number.isFinite(ts) && ts > 978307200000; // > 2001-01-01
  }
  return false;
}

/** Anchor hour-of-day buckets (0..23) to the report period's LAST day so
 *  categories carry a full 'yyyy-mm-dd HH:00:00' datetime. The TFO tooltip
 *  header then correlates with Period Start/End; x-axis ticks are shortened
 *  separately in buildOption. */
function hourAnchoredCategories(data: Array<[number, number]>): string[] {
  const p2 = (n: number) => String(n).padStart(2, "0");
  const anchor = props.periodEnd ? new Date(props.periodEnd) : new Date();
  const base = `${anchor.getFullYear()}-${p2(anchor.getMonth() + 1)}-${p2(anchor.getDate())}`;
  return data.map((d) => {
    const h = Math.min(23, Math.max(0, Math.trunc(Number(d[0]))));
    return `${base} ${p2(h)}:00:00`;
  });
}

// Build categories + numeric series arrays from either bar or time-series data.
function buildAxisData(chart: ReportChartData): {
  categories: string[];
  series: { name: string; data: number[]; color: string }[];
  hourAnchored?: boolean;
} {
  const first = chart.series[0];
  if (chart.type === "bar") {
    if (first?.data?.length > 1 && isEpochSeries(first.data)) {
      const fmt = axisLabelFormat(first.data);
      const categories = first.data.map((d) => fmt(Number(d[0])));
      const series = chart.series.map((s, i) => ({
        name: s.name,
        data: s.data.map((d) => Number(d[1]) || 0),
        color: resolvedColor(chart, i),
      }));
      return { categories, series };
    }
    // Non-epoch multi-point bar (hour-of-day indexes 0..23) → categories
    // carry FULL anchored datetimes (tooltip header); ticks shorten in
    // buildOption. Without a period anchor falls back to plain 'HH:00'.
    if (first?.data?.length > 1) {
      const p2 = (n: number) => String(n).padStart(2, "0");
      const anchored = !!props.periodEnd;
      const categories = anchored
        ? hourAnchoredCategories(first.data)
        : first.data.map((d) => `${p2(Number(d[0]))}:00`);
      const series = chart.series.map((s, i) => ({
        name: s.name,
        data: s.data.map((d) => Number(d[1]) || 0),
        color: resolvedColor(chart, i),
      }));
      return { categories, series, hourAnchored: anchored };
    }
    const categories = chart.series.map((s) => s.name);
    const series = chart.series.map((s, i) => ({
      name: s.name,
      data: categories.map((_, j) => (j === i ? Number(s.data[0]?.[1]) || 0 : 0)),
      color: resolvedColor(chart, i),
    }));
    return { categories, series };
  }

  // time-series — epoch data formats range-aware; non-epoch x values fall
  // back to their raw label (no fake 1970 datetimes in the tooltip header).
  if (!first || first.data.length === 0) return { categories: [], series: [] };
  const categories = isEpochSeries(first.data)
    ? first.data.map((d) => axisLabelFormat(first.data)(Number(d[0])))
    : first.data.map((d) => String(d[0]));
  const series = chart.series.map((s, i) => ({
    name: s.name,
    data: s.data.map((d) => Number(d[1]) || 0),
    color: resolvedColor(chart, i),
  }));
  return { categories, series };
}

// ECharts option — NEVER set grid/legend/dataZoom (TfoChart injects the TFO stack).
function buildOption(chart: ReportChartData, index: number): EChartsOption {
  const { categories, series, hourAnchored } = buildAxisData(chart);
  const stacked = chart.type === "bar";
  return {
    // NO custom tooltip: a custom valueFormatter made resolveTooltip keep
    // the whole caller object, so the TFO standard tooltip (bold
    // yyyy-mm-dd hh:mm:ss header + dashed divider + key:value rows, themed)
    // never applied. trigger-only lets TfoChart inject it; the unit flows
    // through the panel `unit` prop.
    tooltip: { trigger: "axis" },
    xAxis: {
      type: "category",
      data: categories,
      boundaryGap: chart.type === "bar",
      // Full datetime labels are long — rotate + auto-interval keeps ticks
      // readable; the TFO tooltip always shows the full label anyway.
      // Hour-anchored buckets: tick shows only 'HH:00' while the category
      // (and thus the tooltip header) keeps the full yyyy-mm-dd HH:00:00.
      axisLabel: {
        rotate: 30,
        fontSize: 10,
        color: "#94a3b8",
        interval: "auto",
        hideOverlap: true,
        ...(hourAnchored ? { formatter: (value: string) => value.slice(11, 16) } : {}),
      },
    },
    yAxis: { type: "value", name: chart.unit || undefined },
    series: series.map((s) => ({
      name: s.name,
      // Concrete base type is REQUIRED — TfoChart.applyDisplayType only
      // re-types series already typed 'line'/'bar'; a typeless series renders
      // nothing. The toolbar toggle switches among line/bar/area from here.
      type: stacked ? "bar" : "line",
      data: s.data,
      itemStyle: { color: s.color },
      ...(stacked ? { stack: `report-${index}` } : {}),
    })),
  };
}

// Series Queries / Widget Properties rows rendered by TfoChartPanel natively.
function buildQueries(chart: ReportChartData): QueryRow[] {
  return chart.series.map((s, i) => ({
    label: s.name,
    color: resolvedColor(chart, i),
    query: chart.query || "",
    enabled: true,
    dialect: "tfql",
    legend: s.name,
  }));
}

function widgetId(sectionType: string, chartIndex: number): string {
  const prefix =
    sectionType.toUpperCase().replace(/_/g, "").slice(0, 3) || "RPT";
  return `${prefix}1${String(chartIndex + 1).padStart(4, "0")}`;
}

const gridClass = computed(() =>
  props.charts.length > 1 ? "grid grid--2" : "grid",
);
</script>

<template>
  <TfoSectionCard
    v-if="charts && charts.length > 0"
    :title="t('reports.charts.sectionTitle')"
    icon="carbon:chart-multitype"
  >
    <template #actions>
      <TfoBadge variant="info">
        {{ t('reports.charts.countBadge', { n: charts.length }) }}
      </TfoBadge>
    </template>

    <div :class="gridClass">
      <TfoChartPanel
        v-for="(chart, cIndex) in charts"
        :key="cIndex"
        v-model:chart-type="chartTypes[cIndex]"
        :widget-id="widgetId(sectionType, cIndex)"
        :signal="chart.signal || sectionType || 'metrics'"
        icon="chart-line"
        :unit="chart.unit || ''"
        :title="chart.title"
        :description="chart.description || ''"
        :option="buildOption(chart, cIndex)"
        :queries="buildQueries(chart)"
        show-query-bar
      />
    </div>
  </TfoSectionCard>
</template>
