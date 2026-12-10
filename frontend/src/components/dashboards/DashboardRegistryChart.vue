<script setup lang="ts">
/**
 * DashboardRegistryChart — renders a dashboard widget imported from the graph
 * registry through the STANDARD TFO chart panel (TfoChartPanel), driven by
 * useGraphFromRegistry (the same series pipeline the standardized pages use).
 *
 * This replaces the legacy RegistryGraphPanel chrome on dashboards so the View
 * and Edit surfaces both match the TFO Component Graph standard (title+subtitle
 * header, collapsible Series-Queries bar, unit, chart-type toggle).
 *
 * NOTE on data: a registry graph only renders series here when its registry
 * `defaultQueries` are executable (dialect tfql/promql). Graphs whose data comes
 * from a dedicated page API (defaultQueries with dialect:"none") have no portable
 * query and will legitimately show the empty state — the Add-Widget import step
 * warns about these up front.
 */
import { computed, ref } from "vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import { useGraphFromRegistry } from "@/composables/useGraphFromRegistry";
import { getGraphById } from "@/constants/graph-registry";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";

const props = withDefaults(
  defineProps<{ graphId: string; height?: number }>(),
  { height: 240 },
);

const def = computed(() => getGraphById(props.graphId));

const graph = useGraphFromRegistry(props.graphId, { autoRun: true });

const chartType = ref<ChartDisplayType>(
  def.value?.chartType === "bar" ? "bar" : "line",
);

// Executable query rows for the Series-Queries bar (descriptive dialect:"none"
// notes are excluded — they are not runnable).
const ROW_COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4", "#a855f7"];
const queryRows = computed<QueryRow[]>(() =>
  (def.value?.defaultQueries ?? [])
    .filter((q) => q.dialect !== "none" && q.expression.trim() !== "")
    .map((q, i) => ({
      label: q.legend ?? String.fromCharCode(65 + i),
      color: ROW_COLORS[i % ROW_COLORS.length],
      query: q.expression,
      enabled: true,
      dialect: (q.dialect === "promql" ? "promql" : "tfql") as "tfql" | "promql",
      legend: q.legend,
    })),
);

const axisLine = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLine = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabel = { color: "#94a3b8", fontSize: 10 };

const option = computed<EChartsOption>(() => {
  const series = graph.series.value;
  if (!series.length) return { series: [] };
  const isBar = chartType.value === "bar";
  return {
    tooltip: { trigger: "axis" },
    xAxis: { type: "time", axisLine, axisLabel: { ...axisLabel } },
    yAxis: { type: "value", splitLine, axisLabel: { ...axisLabel } },
    series: series.map((s) => ({
      name: s.name,
      type: isBar ? ("bar" as const) : ("line" as const),
      data: s.data,
      color: s.color,
      ...(isBar
        ? {}
        : {
            smooth: true,
            showSymbol: false,
            connectNulls: true,
            lineStyle: { width: 2 },
            areaStyle:
              chartType.value === "area" ? { opacity: 0.12 } : undefined,
          }),
    })),
  };
});
</script>

<template>
  <TfoChartPanel
    v-if="def"
    v-model:chart-type="chartType"
    :widget-id="graphId"
    :signal="def.signalType"
    icon="chart-line"
    :unit="def.unit || ''"
    :title="def.title"
    :subtitle="def.description"
    :description="def.description"
    :option="option"
    :loading="graph.loading.value"
    :queries="queryRows"
    :height="height"
    show-query-bar
    :query-collapsed="true"
  />
</template>
