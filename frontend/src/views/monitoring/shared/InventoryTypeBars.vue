<script setup lang="ts">
/**
 * InventoryTypeBars — shared TFO BarChart for the Cache / Queue inventory pages.
 * Stacked bars: instance count per engine type, split Healthy vs Degraded.
 * Default display type is BAR (chart-type="bar"); TfoChart injects the standard
 * legend/slider/grid stack so this option sets none of them.
 */
import { computed } from "vue";
import { TfoChartPanel, TfoEmptyState } from "@/platform";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";

const props = withDefaults(
  defineProps<{
    instances: Array<{ type: string; status: string }>;
    degradedStatuses: string[];
    title: string;
    subtitle: string;
    healthyLabel: string;
    degradedLabel: string;
    emptyText: string;
    widgetId: string;
    loading?: boolean;
  }>(),
  { loading: false },
);

const types = computed(() => [...new Set(props.instances.map((i) => i.type))].sort());
const degradedSet = computed(() => new Set(props.degradedStatuses));

const degradedCounts = computed(() =>
  types.value.map(
    (ty) => props.instances.filter((i) => i.type === ty && degradedSet.value.has(i.status)).length,
  ),
);
const healthyCounts = computed(() =>
  types.value.map(
    (ty) => props.instances.filter((i) => i.type === ty && !degradedSet.value.has(i.status)).length,
  ),
);

const option = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
  xAxis: { type: "category", data: types.value, axisLabel: { fontSize: 10 } },
  yAxis: { type: "value" },
  series: [
    {
      name: props.healthyLabel,
      type: "bar",
      stack: "inv",
      data: healthyCounts.value,
      itemStyle: { color: "#22c55e" },
    },
    {
      name: props.degradedLabel,
      type: "bar",
      stack: "inv",
      data: degradedCounts.value,
      itemStyle: { color: "#f59e0b" },
    },
  ],
}));

const queries = computed<QueryRow[]>(() => [
  { label: props.healthyLabel, color: "#22c55e", query: "FETCH instances AGGREGATE count BY type WHERE status='healthy'", enabled: true },
  { label: props.degradedLabel, color: "#f59e0b", query: "FETCH instances AGGREGATE count BY type WHERE status IN (degraded,unreachable)", enabled: true },
]);
</script>

<template>
  <div class="inventory-type-bars">
    <TfoEmptyState v-if="!loading && instances.length === 0" icon="carbon:chart-bar" :title="emptyText" />
    <TfoChartPanel
      v-else
      :widget-id="widgetId"
      signal="metrics"
      icon="chart-bar"
      unit="count"
      chart-type="bar"
      :title="title"
      :subtitle="subtitle"
      :description="subtitle"
      :option="option"
      :loading="loading"
      :queries="queries"
      show-query-bar
      :query-collapsed="true"
    />
  </div>
</template>
