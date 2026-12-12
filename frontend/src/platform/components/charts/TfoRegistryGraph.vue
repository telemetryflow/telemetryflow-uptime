<script setup lang="ts">
// TfoRegistryGraph — renders a registry graph (by graphId) through the standard
// v2 TfoChartPanel, so every registry-driven graph is IDENTICAL to the Home
// Overview charts (HOM10005–08): full 10-button toolbar, zoom slider, bottom
// legend, query editor, widget properties, human-readable y-axis.
//
// PERF: the chart is viewport-lazy — it neither queries nor mounts ECharts until
// it scrolls near the viewport. On a page with dozens of registry graphs (e.g. a
// DB instance detail with ~40) this turns a 40-chart query herd on mount into
// only the handful actually on screen; the rest stream in as you scroll.
//
// Replaces the v1 `components/charts/RegistryGraphPanel.vue` (variant="panel").
// One composable call per instance — safe to use inside a v-for.
import { computed, ref } from 'vue'
import type { EChartsOption } from 'echarts'
import TfoChartPanel from '@/platform/components/charts/TfoChartPanel.vue'
import type { ChartDisplayType } from '@/platform/components/charts/TfoChartTypeToggle.vue'
import { useGraphFromRegistry } from '@/composables/useGraphFromRegistry'
import { useInViewport } from '@/composables/useInViewport'

interface OverrideSeries {
  name?: string
  data?: unknown[]
  color?: string
  /** Optional per-series ECharts label (e.g. value-on-bar for category charts). */
  label?: Record<string, unknown>
}

const props = withDefaults(
  defineProps<{
    graphId: string
    instanceId?: string
    height?: number | string
    /** Render these series instead of the registry-fetched ones (caller-driven data). */
    overrideSeries?: OverrideSeries[]
    /** Loading state override for caller-driven data. */
    overrideLoading?: boolean
    /** Category labels for bar charts (switches xAxis from time to category). */
    categoryLabels?: string[]
    /**
     * The caller fully owns this graph's data (via overrideSeries) — do NOT run
     * the registry's own backend fetch. Set this when the series come from a
     * dedicated endpoint (e.g. uptime monitor hourly-stats) rather than the
     * generic telemetry graph API, so the panel never fires a request to an
     * endpoint that does not exist in this deployment. Empty data still skips
     * the fetch (overrideSeries is undefined while a monitor has no points).
     */
    callerDriven?: boolean
  }>(),
  { height: 400, callerDriven: false },
)

// Defer fetch + render until the panel nears the viewport.
const { target, isVisible } = useInViewport()

// A caller-driven panel supplies its own series, so the registry's backend
// fetch is suppressed entirely (never gated back on by visibility).
const fetchEnabled = computed(() => isVisible.value && !props.callerDriven)

const g = useGraphFromRegistry(props.graphId, {
  instanceId: props.instanceId,
  enabled: fetchEnabled,
})

// Prefer caller-supplied series/loading when present; else the fetched registry data.
const series = computed<OverrideSeries[]>(() =>
  props.overrideSeries ?? (g.series.value as OverrideSeries[]),
)
const loading = computed(() =>
  props.overrideLoading !== undefined ? props.overrideLoading : g.loading.value,
)

const chartType = ref<ChartDisplayType>(
  g.definition.chartType === 'bar' ? 'bar' : 'area',
)

const heightPx = computed(() =>
  typeof props.height === 'number' ? `${props.height}px` : props.height,
)

const option = computed<EChartsOption>(() => {
  const useCategory = !!props.categoryLabels && props.categoryLabels.length > 0
  return {
    xAxis: useCategory
      ? { type: 'category', data: props.categoryLabels, axisLabel: { rotate: 30, fontSize: 10, color: '#94a3b8' } }
      : { type: 'time' },
    yAxis: { type: 'value' },
    // Explicit grid for BOTH branches. Leaving the time-series grid undefined let
    // ECharts fall back to its default ~10% left/right margins, which showed as
    // large empty gutters on either side of the plot (e.g. UPT10017). Tight
    // left/right + containLabel makes the series fill the canvas width.
    grid: useCategory
      ? { left: 40, right: 16, top: 28, bottom: 80, containLabel: true }
      : { left: 16, right: 24, top: 28, bottom: 58, containLabel: true },
    series: series.value.map((s) => ({
      type: chartType.value === 'bar' ? 'bar' : 'line',
      smooth: chartType.value !== 'bar',
      showSymbol: false,
      areaStyle: chartType.value === 'area' ? { opacity: 0.12 } : undefined,
      name: s.name,
      data: (s.data ?? []) as number[],
      itemStyle: s.color ? { color: s.color } : undefined,
      lineStyle: s.color ? { color: s.color, width: 2 } : { width: 2 },
      label: s.label,
    })) as EChartsOption['series'],
  }
})
</script>

<template>
  <div ref="target" class="tfo-registry-graph">
    <TfoChartPanel
      v-if="isVisible"
      v-model:chart-type="chartType"
      :title="g.definition.title"
      :subtitle="g.definition.description"
      icon="carbon:chart-line"
      :unit="g.definition.unit"
      :description="g.definition.description"
      :option="option"
      :loading="loading"
      :height="height"
      :widget-id="graphId"
      show-query-bar
      :query-collapsed="true"
    />
    <!-- Height-reserving skeleton so layout stays stable + the observer can see it. -->
    <div
      v-else
      class="tfo-registry-graph__placeholder"
      :style="{ minHeight: heightPx }"
    >
      <span class="tfo-registry-graph__pulse" />
    </div>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-registry-graph.scss"></style>
