<script setup lang="ts">
// TfoSparkline — tiny inline chart for stat cards.
import { computed } from 'vue'
import TfoChart from './TfoChart.vue'
import type { EChartsOption } from 'echarts'

interface Props {
  data: number[]
  color?: string
  height?: number
  area?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  color: '#0d9488',
  height: 36,
  area: true,
})

const option = computed<EChartsOption>(() => ({
  grid: { top: 2, right: 0, bottom: 2, left: 0 },
  xAxis: { type: 'category', show: false },
  yAxis: { type: 'value', show: false },
  series: [
    {
      type: 'line',
      data: props.data,
      smooth: true,
      showSymbol: false,
      lineStyle: { color: props.color, width: 1.6 },
      areaStyle: props.area ? { color: props.color, opacity: 0.18 } : undefined,
    },
  ],
  tooltip: { show: false },
}))
</script>

<template>
  <!--
    Compact tier (inline sparkline): NEVER render the query bar or the time
    badge. TfoChart defaults BOTH `showQueryBar` and `showTimeBadge` to true, so
    without these flags a sparkline explodes into the full TfoQueryEditor panel
    ("Series Queries / Widget Properties") + a "24h" badge — unusable inside a
    stat card or a datatable cell. Mirrors TfoMiniGraph's `:show-query-bar="false"`.
  -->
  <TfoChart
    :option="option"
    :height="height"
    compact
    :show-query-bar="false"
    :show-time-badge="false"
  />
</template>
