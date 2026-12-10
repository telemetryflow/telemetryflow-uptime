<script setup lang="ts">
/* TfoChartTypeToggle — segmented control with line/area/bar mini SVG icons.
 * Ported from v1 ChartTypeToggle.vue. Each button is a 28x22 toggle.
 * Inline SVGs (per spec); active state uses --primary. */
export type ChartDisplayType = 'line' | 'area' | 'bar' | 'stacked-bar'

interface Props {
  modelValue: ChartDisplayType
  showBar?: boolean
  /** 4th toggle: stacked bar. Only meaningful alongside bar, so it is also
   *  hidden when `showBar` is false. Stacks multi-series bars into one total. */
  showStackedBar?: boolean
}

withDefaults(defineProps<Props>(), {
  showBar: true,
  showStackedBar: true,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: ChartDisplayType): void
}>()

function setType(type: ChartDisplayType) {
  emit('update:modelValue', type)
}

/* Mini graph SVG paths — verbatim from v1 */
const linePath = 'M2,14 L6,10 L10,12 L14,6 L18,8 L22,4'
const areaPath = 'M2,14 L6,10 L10,12 L14,6 L18,8 L22,4 L22,16 L2,16 Z'
const barRects = [
  { x: 2, width: 4, height: 8, y: 8 },
  { x: 8, width: 4, height: 12, y: 4 },
  { x: 14, width: 4, height: 6, y: 10 },
  { x: 20, width: 4, height: 10, y: 6 },
]
/* Stacked bar: each column is a base segment (solid) + a top segment (faint),
 * contiguous, to read as one stacked column. */
const stackedBarBase = [
  { x: 3, width: 5, height: 7, y: 9 },
  { x: 11, width: 5, height: 9, y: 7 },
  { x: 19, width: 5, height: 6, y: 10 },
]
const stackedBarTop = [
  { x: 3, width: 5, height: 5, y: 4 },
  { x: 11, width: 5, height: 4, y: 3 },
  { x: 19, width: 5, height: 5, y: 5 },
]
</script>

<template>
  <div class="tfo-ct-toggle">
    <button
      class="tfo-ct-btn"
      :class="{ 'is-active': modelValue === 'line' }"
      title="Line"
      aria-label="Line chart"
      @click="setType('line')"
    >
      <svg viewBox="0 0 24 18" class="tfo-ct-mini">
        <path
          :d="linePath"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>

    <button
      class="tfo-ct-btn"
      :class="{ 'is-active': modelValue === 'area' }"
      title="Area"
      aria-label="Area chart"
      @click="setType('area')"
    >
      <svg viewBox="0 0 24 18" class="tfo-ct-mini">
        <path :d="areaPath" fill="currentColor" opacity="0.3" />
        <path
          :d="linePath"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>

    <button
      v-if="showBar"
      class="tfo-ct-btn"
      :class="{ 'is-active': modelValue === 'bar' }"
      title="Bar"
      aria-label="Bar chart"
      @click="setType('bar')"
    >
      <svg viewBox="0 0 26 18" class="tfo-ct-mini">
        <rect
          v-for="(r, i) in barRects"
          :key="i"
          :x="r.x"
          :y="r.y"
          :width="r.width"
          :height="r.height"
          rx="1"
          fill="currentColor"
        />
      </svg>
    </button>

    <button
      v-if="showBar && showStackedBar"
      class="tfo-ct-btn"
      :class="{ 'is-active': modelValue === 'stacked-bar' }"
      title="Stacked bar"
      aria-label="Stacked bar chart"
      @click="setType('stacked-bar')"
    >
      <svg viewBox="0 0 27 18" class="tfo-ct-mini">
        <rect
          v-for="(r, i) in stackedBarBase"
          :key="`b${i}`"
          :x="r.x"
          :y="r.y"
          :width="r.width"
          :height="r.height"
          rx="1"
          fill="currentColor"
        />
        <rect
          v-for="(r, i) in stackedBarTop"
          :key="`t${i}`"
          :x="r.x"
          :y="r.y"
          :width="r.width"
          :height="r.height"
          rx="1"
          fill="currentColor"
          opacity="0.45"
        />
      </svg>
    </button>
  </div>
</template>
