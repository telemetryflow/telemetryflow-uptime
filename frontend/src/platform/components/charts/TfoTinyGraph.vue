<script setup lang="ts">
// TfoTinyGraph — HALF-SIZE variant of TfoMiniGraph. Same design language (head +
// title + toolbar + value badges + chart body) at ~1/2 the footprint, for very
// dense grids and inline sparkline-style cards.
//
// Unlike TfoMiniGraph it is NOT limited to line/area/bar: pass a raw ECharts
// `option` to render ANY chart type (pie/donut, gauge/speedometer, scatter,
// radar, …). The built-in line/area/bar toggle is only shown in `series` mode.
import { ref, computed } from 'vue'
import { CHART_HEIGHT_TINY } from '@/constants/graph-styles'
import type { EChartsOption } from 'echarts'

interface Series {
  name: string
  data: Array<[number, number] | number>
}

interface Props {
  title: string
  icon?: string
  value?: string
  /** Convenience mode: line/area/bar built from series (with the type toggle). */
  series?: Series[]
  /** Full ECharts option — use for ANY chart type (donut, gauge, …). Takes
   *  precedence over `series`; the line/area/bar toggle is hidden in this mode. */
  option?: EChartsOption
  unit?: string
  height?: number
  showControls?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  height: CHART_HEIGHT_TINY,
  showControls: true,
})

type ChartType = 'line' | 'area' | 'bar'
const chartType = ref<ChartType>('line')

// Half of the mini-graph ceiling (300 → 150). Tiny-graphs floor small.
const cappedHeight = computed(() => Math.min(150, props.height))

// The type toggle only makes sense for the built-in series (line/area/bar) mode.
const isCustomOption = computed(() => !!props.option)
const showToggle = computed(() => props.showControls && !isCustomOption.value)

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
    .filter((b) => b.text.length > 0)
})

// Time x-axis when every datum is a [timestamp, value] pair → drag-to-select-time
// works even on this tiny series graph (inherited from TfoChart). Plain-number
// series fall back to a category axis (no time dimension to select).
const isTimeData = computed(() =>
  !!props.series &&
  props.series.length > 0 &&
  props.series.every(
    (s) =>
      Array.isArray(s.data) &&
      s.data.length > 0 &&
      s.data.every((d) => Array.isArray(d) && d.length === 2),
  ),
)

const seriesOption = computed<EChartsOption>(() => {
  const colors = ['#0d9488', '#3b82f6', '#f59e0b', '#8b5cf6', '#06b6d4']
  return {
    grid: { top: 3, right: 3, bottom: 3, left: 3 },
    xAxis: { type: isTimeData.value ? ('time' as const) : ('category' as const), show: false },
    yAxis: { type: 'value' as const, show: false },
    tooltip: { trigger: 'axis', confine: true },
    series: (props.series ?? []).map((s, i) => ({
      name: s.name,
      type: (chartType.value === 'bar' ? 'bar' : 'line') as 'bar' | 'line',
      data: s.data,
      smooth: chartType.value !== 'bar',
      showSymbol: false,
      lineStyle: { color: colors[i % colors.length], width: 1.4 },
      itemStyle: { color: colors[i % colors.length] },
      areaStyle:
        chartType.value === 'area'
          ? { color: colors[i % colors.length], opacity: 0.15 }
          : undefined,
    })),
  }
})

// Raw option wins (any chart type); otherwise build the line/area/bar option.
const option = computed<EChartsOption>(() => props.option ?? seriesOption.value)
</script>

<template>
  <div class="tfo-tiny-graph">
    <div class="tfo-tiny-graph__head">
      <div class="tfo-tiny-graph__title-row">
        <TfoIcon v-if="icon" :icon="icon" :size="12" class="tfo-tiny-graph__icon" />
        <span class="tfo-tiny-graph__title">{{ title }}</span>

        <!-- Toolbar (revamped tfo-ct-toolbar, tiny-graph sized): compact type
             toggle, pinned to the right of the title row. -->
        <div v-if="showToggle" class="tfo-tiny-graph__toolbar tfo-ct-toolbar tfo-ct-toolbar--tiny">
          <button
            v-for="t in (['line', 'area', 'bar'] as ChartType[])"
            :key="t"
            class="tfo-tiny-graph__ctrl-btn"
            :class="{ 'is-active': chartType === t }"
            :title="t"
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
              :size="9"
            />
          </button>
        </div>
      </div>

      <div v-if="valueBadges.length" class="tfo-tiny-graph__badges">
        <template v-for="(badge, i) in valueBadges" :key="badge.text">
          <span
            class="tfo-tiny-graph__badge"
            :style="{ color: badge.color, background: badge.bg }"
          >{{ badge.text }}</span>
          <span v-if="i < valueBadges.length - 1" class="tfo-tiny-graph__sep">of</span>
        </template>
      </div>
    </div>

    <div class="tfo-tiny-graph__body">
      <!-- Compact/tiny tier: no query bar (matches TfoMiniGraph + the documented
           compact-tier standard — the TfoQueryEditor panel must never render on a
           tiny inline graph). -->
      <TfoChart :option="option" :height="cappedHeight" compact :show-query-bar="false" />
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/platform/components/charts/TfoTinyGraph.scss"></style>
