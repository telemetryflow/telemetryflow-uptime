<script setup lang="ts">
// TfoHealthDonut — compact donut/ring health summary (e.g. 42 up / 3 degraded
// / 1 down) with center total + legend chips. Built on TfoChart (ECharts pie).
import { computed } from 'vue'
import TfoChart from '@/platform/components/charts/TfoChart.vue'
import type { EChartsOption } from 'echarts'

export interface HealthSegment {
  label: string
  value: number
  color: string
}

interface Props {
  title?: string
  icon?: string
  segments: HealthSegment[]
  loading?: boolean
  /** Center label under the total (default "Total"). */
  totalLabel?: string
  height?: number
}

const props = withDefaults(defineProps<Props>(), {
  icon: 'carbon:health-cross',
  loading: false,
  totalLabel: 'Total',
  height: 220,
})

const emit = defineEmits<{ 'segment-click': [segment: HealthSegment] }>()

const total = computed(() => props.segments.reduce((acc, s) => acc + s.value, 0))

const option = computed<EChartsOption>(() => ({
  tooltip: {
    trigger: 'item',
    formatter: '{b}: {c} ({d}%)',
  },
  // Suppress TfoChart's injected bottom legend on the canvas — this donut renders
  // its own HTML legend chips below (label · value · %), so the in-canvas legend
  // would be a duplicate ("● Up" under the ring next to "Up 3 100%").
  legend: { show: false },
  series: [
    {
      type: 'pie',
      radius: ['62%', '84%'],
      center: ['50%', '50%'],
      avoidLabelOverlap: false,
      label: { show: false },
      labelLine: { show: false },
      itemStyle: { borderRadius: 4, borderWidth: 2, borderColor: 'transparent' },
      emphasis: { scaleSize: 4 },
      data: props.segments.map((s) => ({
        name: s.label,
        value: s.value,
        itemStyle: { color: s.color },
      })),
    },
  ],
}))

function pct(segment: HealthSegment): string {
  if (total.value === 0) return '0%'
  return `${Math.round((segment.value / total.value) * 100)}%`
}
</script>

<template>
  <section class="tfo-health-donut">
    <header v-if="title" class="tfo-health-donut__head">
      <TfoIcon :icon="icon" :size="16" />
      <span class="tfo-health-donut__title">{{ title }}</span>
      <div class="tfo-health-donut__actions"><slot name="actions" /></div>
    </header>

    <div class="tfo-health-donut__body" :aria-busy="loading">
      <div v-if="loading" class="tfo-health-donut__skeleton" />
      <template v-else>
        <div class="tfo-health-donut__ring">
          <TfoChart
            :option="option"
            :height="height"
            :show-query-bar="false"
            :show-time-badge="false"
          />
          <div class="tfo-health-donut__center">
            <span class="tfo-health-donut__total">{{ total }}</span>
            <span class="tfo-health-donut__total-label">{{ totalLabel }}</span>
          </div>
        </div>
        <div class="tfo-health-donut__legend">
          <button
            v-for="seg in segments"
            :key="seg.label"
            type="button"
            class="tfo-health-donut__chip"
            @click="emit('segment-click', seg)"
          >
            <span class="tfo-health-donut__dot" :style="{ background: seg.color }" />
            <span class="tfo-health-donut__chip-label">{{ seg.label }}</span>
            <span class="tfo-health-donut__chip-value">{{ seg.value }}</span>
            <span class="tfo-health-donut__chip-pct">{{ pct(seg) }}</span>
          </button>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped src="@/platform/styles/components/_tfo-health-donut.scss"></style>
