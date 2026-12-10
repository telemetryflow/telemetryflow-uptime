<script setup lang="ts">
// TfoMiniGraph — compact chart card with title, optional value badge, and chart type switcher.
// Use for dense monitoring grids. Backed by TfoChart (ECharts).
import { ref, computed } from 'vue'
import { CHART_HEIGHT_COMPACT } from '@/constants/graph-styles'
import type { EChartsOption } from 'echarts'

interface Series {
  name: string
  data: Array<[number, number] | number>
}

interface Props {
  title: string
  icon?: string
  value?: string
  series: Series[]
  unit?: string
  height?: number
  showControls?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  height: CHART_HEIGHT_COMPACT,
  showControls: true,
})

type ChartType = 'line' | 'area' | 'bar'
const chartType = ref<ChartType>('line')

// Mini-graphs are capped at 300px tall (design standard) — regular graphs floor
// at 500px, mini-graphs ceiling at 300px.
const cappedHeight = computed(() => Math.min(300, props.height))

const BADGE_PALETTE = [
  { color: '#0d9488', bg: 'rgba(13,148,136,0.12)' },
  { color: '#3b82f6', bg: 'rgba(59,130,246,0.12)' },
  { color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
  { color: '#8b5cf6', bg: 'rgba(139,92,246,0.12)' },
] as const

const valueBadges = computed(() => {
  if (!props.value) return []
  return props.value
    .split('/')
    .map((part, i) => ({
      text: part.trim(),
      ...BADGE_PALETTE[i % BADGE_PALETTE.length],
    }))
    .filter(b => b.text.length > 0)
})

// Use a TIME x-axis when every datum is a [timestamp, value] pair, so even this
// compact graph supports drag-to-select-time (inherited from TfoChart). Falls
// back to a category axis for plain-number series (no time to select).
const isTimeData = computed(() =>
  props.series.length > 0 &&
  props.series.every(
    (s) =>
      Array.isArray(s.data) &&
      s.data.length > 0 &&
      s.data.every((d) => Array.isArray(d) && d.length === 2),
  ),
)

const option = computed<EChartsOption>(() => {
  const colors = ['#0d9488', '#3b82f6', '#f59e0b', '#8b5cf6', '#06b6d4']
  return {
    grid: { top: 4, right: 4, bottom: 4, left: 4 },
    xAxis: { type: isTimeData.value ? ('time' as const) : ('category' as const), show: false },
    yAxis: { type: 'value' as const, show: false },
    tooltip: { trigger: 'axis', confine: true },
    series: props.series.map((s, i) => ({
      name: s.name,
      type: (chartType.value === 'bar' ? 'bar' : 'line') as 'bar' | 'line',
      data: s.data,
      smooth: chartType.value !== 'bar',
      showSymbol: false,
      lineStyle: { color: colors[i % colors.length], width: 1.6 },
      itemStyle: { color: colors[i % colors.length] },
      areaStyle:
        chartType.value === 'area'
          ? { color: colors[i % colors.length], opacity: 0.15 }
          : undefined,
    })),
  }
})
</script>

<template>
  <div class="tfo-mini-graph">
    <div class="tfo-mini-graph__head">
      <div class="tfo-mini-graph__title-row">
        <TfoIcon v-if="icon" :icon="icon" :size="16" class="tfo-mini-graph__icon" />
        <span class="tfo-mini-graph__title">{{ title }}</span>
        <div v-if="showControls" class="tfo-mini-graph__controls">
          <button
            v-for="t in (['line', 'area', 'bar'] as ChartType[])"
            :key="t"
            class="tfo-mini-graph__ctrl-btn"
            :class="{ 'is-active': chartType === t }"
            @click="chartType = t"
          >
            <TfoIcon
              :icon="
                t === 'line'
                  ? 'carbon:chart-line'
                  : t === 'area'
                    ? 'carbon:chart-area'
                    : 'carbon:chart-bar'
              "
              :size="11"
            />
          </button>
        </div>
      </div>
      <div v-if="valueBadges.length" class="tfo-mini-graph__badges">
        <template v-for="(badge, i) in valueBadges" :key="badge.text">
          <span
            class="tfo-mini-graph__badge"
            :style="{ color: badge.color, background: badge.bg }"
          >{{ badge.text }}</span>
          <span v-if="i < valueBadges.length - 1" class="tfo-mini-graph__sep">of</span>
        </template>
      </div>
    </div>
    <div class="tfo-mini-graph__body">
      <TfoChart :option="option" :height="cappedHeight" compact :show-query-bar="false" />
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/platform/components/charts/TfoMiniGraph.scss"></style>
