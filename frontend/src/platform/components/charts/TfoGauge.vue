<script setup lang="ts">
// TfoGauge — circular gauge with brand-colored value.
import { computed } from 'vue'
import TfoChart from './TfoChart.vue'
import { formatBytes, fmtAxisNum } from '@/utils/format'
import type { EChartsOption } from 'echarts'

interface Props {
  value: number
  max?: number
  label?: string
  unit?: string
  color?: string
  height?: number
  /** When set, the query-editor panels (Series/Widget Properties/Queries) render
   *  with real Widget-Properties badges (ID/SIGNAL/UNIT). Omit for a bare gauge. */
  widgetId?: string
  signal?: string
}
const props = withDefaults(defineProps<Props>(), {
  max: 100,
  unit: '%',
  color: '#0d9488',
  height: 120,
  widgetId: '',
  signal: '',
})

// Human-readable value: bytes → "24.7 KB", else compact k/M/B + unit suffix.
const isBytesUnit = computed(() => /^(bytes?|by|b)$/i.test((props.unit || '').trim()))
function formatValue(n: number): string {
  if (isBytesUnit.value) return formatBytes(n)
  const num = fmtAxisNum(n)
  const u = props.unit || ''
  if (!u) return num
  if (u === '%') return `${num}%`
  return `${num} ${u}`
}

const option = computed<EChartsOption>(() => ({
  series: [
    {
      type: 'gauge',
      startAngle: 200,
      endAngle: -20,
      min: 0,
      max: props.max,
      radius: '90%',
      progress: {
        show: true,
        width: 8,
        roundCap: true,
        itemStyle: { color: props.color },
      },
      axisLine: {
        lineStyle: { width: 8, color: [[1, 'rgba(148, 163, 184, 0.2)']] },
      },
      pointer: { show: false },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: { show: false },
      anchor: { show: false },
      detail: {
        valueAnimation: true,
        offsetCenter: [0, '10%'],
        fontSize: 20,
        fontWeight: 700,
        // Colorful value in the gauge's brand color; human-readable formatting.
        color: props.color,
        formatter: (val: unknown) => formatValue(Number(val)),
      },
      data: [{ value: props.value }],
    },
  ],
}))
</script>

<template>
  <div style="text-align: center">
    <TfoChart
      :option="option"
      :height="height"
      :unit="unit"
      :widget-id="widgetId"
      :signal="signal"
      :show-query-bar="!!widgetId"
      :show-time-badge="false"
    />
    <div v-if="label" class="text-muted" style="font-size: 0.74rem; margin-top: -8px">
      {{ label }}
    </div>
  </div>
</template>
