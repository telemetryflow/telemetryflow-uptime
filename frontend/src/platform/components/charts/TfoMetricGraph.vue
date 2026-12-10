<script setup lang="ts">
// TfoMetricGraph — viewport-lazy timeseries panel for an ARBITRARY metric name
// (no registry def required). Mirrors TfoRegistryGraph, but drives useQueryPanel
// directly with a single inline TFQL query so ANY collected metric can be charted
// by name — this is what powers the data-driven "All Metrics" sections where a
// curated GraphDefinition may not exist.
//
// One useQueryPanel instance per component — safe inside a v-for. Fetch + ECharts
// init are deferred until the panel nears the viewport (useInViewport), so a grid
// of hundreds of metrics only queries the handful actually on screen; the rest
// stream in on scroll. Refetch is debounced on global time-range changes.
import { computed, onMounted, ref, watch } from 'vue'
import type { EChartsOption } from 'echarts'
import TfoChartPanel from '@/platform/components/charts/TfoChartPanel.vue'
import type { ChartDisplayType } from '@/platform/components/charts/TfoChartTypeToggle.vue'
import type { QueryRow } from '@/platform/components/charts/TfoQueryEditor.vue'
import { useQueryPanel } from '@/composables/useQueryPanel'
import { useInViewport } from '@/composables/useInViewport'
import { useAppStore } from '@/store'

const props = withDefaults(
  defineProps<{
    /** Raw metric name or TFQL expression to chart (e.g. "db.clickhouse.system.Query"). */
    metricName: string
    /** DB instance ID for DB-table metric filtering. */
    instanceId?: string
    /** Panel title (defaults to the metric name). */
    title?: string
    /** Y-axis unit hint. */
    unit?: string
    height?: number | string
  }>(),
  { height: 400 },
)

const appStore = useAppStore()

// Defer fetch + render until the panel nears the viewport.
const { target, isVisible } = useInViewport()

const panel = useQueryPanel({
  widgetType: 'timeseries',
  widgetTitle: props.title ?? props.metricName,
  instanceId: props.instanceId,
  start: appStore.globalTimeRange.start,
  end: appStore.globalTimeRange.end,
  initialQueries: [
    {
      type: 'metric',
      query: props.metricName,
      dialect: 'tfql',
      legend: props.title ?? props.metricName,
      enabled: true,
    },
  ],
})

// Forward the inline metric query to the panel so its query-bar AND the
// JSON/CSV export carry the real TFQL. Dynamic metrics have no registry
// GraphDefinition, so this is the only source of the chart's query.
const panelQueries = computed<QueryRow[]>(() => [
  {
    label: props.title ?? props.metricName,
    color: '',
    query: props.metricName,
    enabled: true,
    dialect: 'tfql',
    legend: props.title ?? props.metricName,
  },
])

// Fire the initial fetch the first time the panel becomes visible; refetch
// (debounced) whenever the global time range changes after that.
let didInitialFetch = false
function runInitial() {
  if (didInitialFetch) return
  didInitialFetch = true
  panel.setTimeRange(appStore.globalTimeRange.start, appStore.globalTimeRange.end)
  panel.runAllQueries()
}

onMounted(() => {
  if (isVisible.value) runInitial()
})
watch(isVisible, (v) => {
  if (v) runInitial()
})

let debounceTimer: ReturnType<typeof setTimeout> | null = null
watch(
  () => appStore.globalTimeRange,
  ({ start, end }) => {
    if (!didInitialFetch) return
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      panel.setTimeRange(start, end)
      panel.runAllQueries()
    }, 250)
  },
)

const chartType = ref<ChartDisplayType>('area')

const heightPx = computed(() =>
  typeof props.height === 'number' ? `${props.height}px` : props.height,
)

const option = computed<EChartsOption>(() => ({
  xAxis: { type: 'time' },
  yAxis: { type: 'value' },
  series: panel.mergedSeries.value.map((s) => ({
    type: chartType.value === 'bar' ? 'bar' : 'line',
    smooth: chartType.value !== 'bar',
    showSymbol: false,
    areaStyle: chartType.value === 'area' ? { opacity: 0.12 } : undefined,
    name: s.name,
    data: s.data,
    itemStyle: s.color ? { color: s.color } : undefined,
    lineStyle: s.color ? { color: s.color, width: 2 } : { width: 2 },
  })) as EChartsOption['series'],
}))
</script>

<template>
  <div ref="target" class="tfo-metric-graph">
    <TfoChartPanel
      v-if="isVisible"
      v-model:chart-type="chartType"
      :title="title ?? metricName"
      icon="carbon:chart-line"
      :unit="unit"
      :option="option"
      :loading="panel.loading.value"
      :height="height"
      :widget-id="metricName"
      :queries="panelQueries"
      show-query-bar
      :query-collapsed="true"
    />
    <!-- Height-reserving skeleton so layout stays stable + the observer can see it. -->
    <div
      v-else
      class="tfo-metric-graph__placeholder"
      :style="{ minHeight: heightPx }"
    >
      <span class="tfo-metric-graph__pulse" />
    </div>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-metric-graph.scss"></style>
