<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
/**
 * DashboardWidget — renders a dashboard Widget on the builder canvas.
 *
 * Chart widget types (timeseries / bar) render through the TFO Graph Standard
 * component `TfoChartPanel` (widget-id, signal, unit, Series Queries bar) with
 * live data from useQueryPanel. Non-chart types (stat/gauge/table/text/…) fall
 * back to the existing GraphPanel renderer which supports them.
 */
import { onMounted, watch, computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import { GraphPanel } from "@/components/charts";
import DashboardRegistryChart from "./DashboardRegistryChart.vue";
import { getGraphById } from "@/constants/graph-registry";
import { useQueryPanel } from "@/composables/useQueryPanel";
import { QUERY_LABELS, LABEL_COLORS } from "@/composables/useQueryPanel";
import { useAppStore } from "@/store";
import { CHART_WIDGET_TYPES } from "@/utils/dashboard-widget";
import type { Widget } from "@/types/dashboard";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";

interface Props {
  widget: Widget;
  editable?: boolean;
  chartHeight?: string;
}
const props = withDefaults(defineProps<Props>(), {
  editable: false,
  chartHeight: "150px",
});

const { t } = useI18n();
const appStore = useAppStore();

const isChart = computed(() => CHART_WIDGET_TYPES.has(props.widget.type));

// A widget imported from a Widget Properties ID renders through the registry's
// OWN panel (RegistryGraphPanel) so it reproduces the reference graph EXACTLY —
// same metrics, series, unit and TFO-graph chrome — instead of re-executing a
// generic query. Only when the id resolves to a real registry graph.
const registryGraphId = computed<string | null>(() => {
  const id = props.widget.options.widgetId;
  return id && getGraphById(id) ? id : null;
});

// Live data — only spin up the query panel for chart types.
const panel = useQueryPanel({
  widgetType: props.widget.type,
  initialQueries: props.widget.queries,
  widgetTitle: props.widget.options.title,
  start: appStore.globalTimeRange.start,
  end: appStore.globalTimeRange.end,
});

onMounted(() => {
  if (!isChart.value) return;
  panel.setTimeRange(appStore.globalTimeRange.start, appStore.globalTimeRange.end);
  panel.runAllQueries();
});

watch(
  () => appStore.globalTimeRange,
  ({ start, end }) => {
    if (!isChart.value) return;
    panel.setTimeRange(start, end);
    panel.runAllQueries();
  },
);

watch(
  () => props.widget.queries,
  () => {
    if (isChart.value) panel.runAllQueries();
  },
  { deep: true },
);

// Registry id when imported, else a stable generated DSH id for anchors/alerts.
const widgetId = computed(
  () => props.widget.options.widgetId || `DSH${props.widget.id.slice(0, 8)}`,
);
const signal = computed(() => props.widget.options.signal || "metrics");

// Map widget queries → TfoChartPanel Series Queries display rows.
const queryRows = computed<QueryRow[]>(() =>
  props.widget.queries.map((q, i) => ({
    label: q.label ?? QUERY_LABELS[i] ?? String.fromCharCode(65 + i),
    color: LABEL_COLORS[i % LABEL_COLORS.length],
    query: q.query,
    enabled: q.enabled !== false,
    dialect: q.dialect ?? "tfql",
    legend: q.legend,
  })),
);

const axisLine = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLine = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabel = { color: "#94a3b8", fontSize: 10 };

const option = computed<EChartsOption>(() => {
  const series = panel.mergedSeries.value;
  if (!series.length) return { series: [] };

  if (props.widget.type === "bar") {
    return {
      tooltip: { trigger: "axis" },
      xAxis: { type: "time", axisLine, axisLabel: { ...axisLabel } },
      yAxis: { type: "value", splitLine, axisLabel: { ...axisLabel } },
      series: series.map((s) => ({
        name: s.name,
        type: "bar",
        data: s.data,
        color: s.color,
      })),
    };
  }

  return {
    tooltip: { trigger: "axis" },
    xAxis: { type: "time", axisLine, axisLabel: { ...axisLabel } },
    yAxis: { type: "value", splitLine, axisLabel: { ...axisLabel } },
    series: series.map((s) => ({
      name: s.name,
      type: "line",
      smooth: true,
      showSymbol: false,
      connectNulls: true,
      data: s.data,
      color: s.color,
      lineStyle: { width: 2 },
      areaStyle: { opacity: 0.08 },
    })),
  };
});
</script>

<template>
  <DashboardRegistryChart
    v-if="registryGraphId"
    :graph-id="registryGraphId"
    :height="CHART_HEIGHT_MINI"
  />
  <TfoChartPanel
    v-else-if="isChart"
    :widget-id="widgetId"
    :signal="signal"
    :icon="widget.options.icon || 'chart-line'"
    :unit="widget.options.unit || ''"
    :title="widget.options.title"
    :subtitle="widget.options.description || t('dashboards.widget.chartSubtitle')"
    :description="widget.options.description || ''"
    :option="option"
    :loading="panel.loading.value"
    :queries="queryRows"
    :height="CHART_HEIGHT_MINI"
    show-query-bar
    :query-collapsed="true"
  />
  <GraphPanel
    v-else
    :widget="widget"
    :editable="editable"
    :query-collapsed="true"
    :chart-height="chartHeight"
  />
</template>
