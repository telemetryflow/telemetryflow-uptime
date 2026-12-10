<script setup lang="ts">
/* TfoChartLegendPanel — reusable right-side legend panel for chart zoom / detail
 * views. Two layouts, driven purely by series count:
 *   • ≥4 series  → `.stats-grid` renders 1 row × 4 columns (compact MIN/MAX/AVG/LAST)
 *   • 1–3 series → `.few-series` / `.single-series` → 2 rows × 2 columns (roomier)
 * Also supports a pie/donut slice legend.
 *
 * Styling is the single global source of truth in
 *   src/styles/refactor/registry/_chart-zoom-modal.scss  (scoped under `.legend-panel`)
 * so this SFC carries NO <style> block — it only composes the markup + behavior.
 */
import { computed } from 'vue'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'
import { humanAxisFormatter } from '@/utils/format'

export interface LegendSeriesStat {
  name: string
  color: string
  visible: boolean
  pointCount: number
  min: number
  max: number
  avg: number
  last: number
}

export interface LegendPieSlice {
  name: string
  value: number
  color: string
  pct: number
}

interface Props {
  /** Time-series stats (ignored when `isPie` is true). */
  series?: LegendSeriesStat[]
  /** Pie / donut slices (used when `isPie` is true). */
  pieSlices?: LegendPieSlice[]
  /** Render the pie/donut slice legend instead of the time-series legend. */
  isPie?: boolean
  /** Optional unit shown per series row (e.g. "ms", "req/s"). */
  unit?: string
  /** Name of the currently highlighted series (for `.is-highlighted`). */
  highlighted?: string | null
  /** Total sample points (rendered in the "N / N points" strip). */
  totalPoints?: number
  /** Pre-computed pie total (rendered in the pie "Total:" strip). */
  pieTotalValue?: number
}

const props = withDefaults(defineProps<Props>(), {
  series: () => [],
  pieSlices: () => [],
  isPie: false,
  unit: '',
  highlighted: null,
  totalPoints: 0,
  pieTotalValue: 0,
})

const emit = defineEmits<{
  (e: 'toggle', name: string): void
  (e: 'hover', name: string): void
  (e: 'leave'): void
}>()

const isSingleSeries = computed(() => props.series.length === 1)
// 1–3 series → roomier 2×2 MIN/MAX/AVG/LAST layout.
const isFewSeries = computed(
  () => props.series.length >= 1 && props.series.length <= 3,
)

const hasContent = computed(() =>
  props.isPie ? props.pieSlices.length > 0 : props.series.length > 0,
)

// Format the MIN/MAX/AVG/LAST stats with the SAME global human-readable
// formatter the chart's y-axis + tooltip use (chosen by `unit`), so the legend
// stats read identically to the axis and large values scale to k/M/B/T instead
// of capping at "M" and overflowing the stat column.
const fmt = computed(() => humanAxisFormatter(props.unit))
</script>

<template>
  <div
    v-if="hasContent"
    class="legend-panel"
    :class="{
      'single-series': !isPie && isSingleSeries,
      'few-series': !isPie && isFewSeries,
    }"
  >
    <!-- ── Pie / donut legend ──────────────────────────────────────────── -->
    <template v-if="isPie">
      <div class="legend-header">
        <span class="legend-title">Legend</span>
        <span class="legend-count">{{ pieSlices.length }} slices</span>
      </div>
      <div class="visible-points-row">
        <TfoIcon icon="dot-mark" :size="12" />
        <span class="visible-points-text">Total: {{ fmt(pieTotalValue) }}</span>
      </div>
      <div class="legend-series-list">
        <div
          v-for="slice in pieSlices"
          :key="slice.name"
          class="legend-series-card pie-slice-card"
        >
          <div class="series-name-row">
            <span class="legend-color" :style="{ background: slice.color }" />
            <span class="series-name">{{ slice.name }}</span>
            <span class="pie-slice-pct" :style="{ color: slice.color }">{{ slice.pct }}%</span>
          </div>
          <div class="pie-slice-value">{{ fmt(slice.value) }}</div>
        </div>
      </div>
    </template>

    <!-- ── Time-series legend ──────────────────────────────────────────── -->
    <template v-else>
      <div class="legend-header">
        <span class="legend-title">Legend</span>
        <span class="legend-count">{{ series.length }} series</span>
      </div>
      <div class="visible-points-row">
        <TfoIcon icon="dot-mark" :size="12" />
        <span class="visible-points-text">{{ totalPoints }} / {{ totalPoints }} points</span>
      </div>
      <div class="legend-series-list">
        <div
          v-for="stat in series"
          :key="stat.name"
          class="legend-series-card"
          :class="{ 'is-hidden': !stat.visible, 'is-highlighted': highlighted === stat.name }"
          @click="emit('toggle', stat.name)"
          @mouseenter="emit('hover', stat.name)"
          @mouseleave="emit('leave')"
        >
          <div class="series-name-row">
            <span class="legend-color" :style="{ background: stat.color }" />
            <span class="series-name">{{ stat.name }}</span>
            <span v-if="unit" class="series-unit">{{ unit }}</span>
            <TfoIcon v-if="!stat.visible" icon="close" :size="12" class="hidden-icon" />
          </div>
          <div class="stats-grid">
            <div class="stat-item">
              <div class="stat-label">MIN</div>
              <div class="stat-value">{{ fmt(stat.min) }}</div>
            </div>
            <div class="stat-item">
              <div class="stat-label">MAX</div>
              <div class="stat-value">{{ fmt(stat.max) }}</div>
            </div>
            <div class="stat-item">
              <div class="stat-label">AVG</div>
              <div class="stat-value">{{ fmt(stat.avg) }}</div>
            </div>
            <div class="stat-item">
              <div class="stat-label">LAST</div>
              <div class="stat-value" :style="{ color: stat.color }">{{ fmt(stat.last) }}</div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
