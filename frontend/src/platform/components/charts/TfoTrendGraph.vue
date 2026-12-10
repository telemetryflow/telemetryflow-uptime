<script setup lang="ts">
// TfoTrendGraph — the standard detail-panel trend chart (Uptime "Response
// Time Trends" reference): TfoVolumeBars with a real time axis (HH:mm ticks)
// and the rich TFO tooltip, framed in a bordered surface card that scales
// full-width. Registered platform component — reuse for every drawer/panel
// trend (QAN Load/Calls/Response Time, uptime, latency, …).
import { computed } from 'vue'
import TfoVolumeBars from '@/platform/components/charts/TfoVolumeBars.vue'
import TfoEmptyState from '@/platform/components/empty-state/TfoEmptyState.vue'

interface Props {
  /** Section title (rendered above the chart). */
  title?: string
  /** Per-bucket values (single-series trend). */
  data?: number[]
  /** Per-bar stacked segments (bottom→top) — alternative to `data`. */
  segments?: { value: number; color: string; label?: string }[][]
  /** Per-bar epoch-ms timestamps (index-aligned). */
  timestamps?: number[]
  /** Time-axis window start (epoch ms). */
  axisStartMs?: number
  /** Time-axis window end (epoch ms). */
  axisEndMs?: number
  /** Tooltip key label (e.g. "Response Time"). */
  valueLabel?: string
  /** Unit word shown after the value in tooltips (e.g. "ms", "checks"). */
  unitLabel?: string
  /** Single-series bar color. */
  color?: string
  /** Chart body height (px) — default 110 like the Uptime reference. */
  height?: number
  /** Empty-state title when there is no data. */
  emptyTitle?: string
  /** Empty-state icon. */
  emptyIcon?: string
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  data: () => [],
  segments: undefined,
  timestamps: undefined,
  axisStartMs: undefined,
  axisEndMs: undefined,
  valueLabel: '',
  unitLabel: '',
  color: '#0d9488',
  height: 110,
  emptyTitle: 'No data available',
  emptyIcon: 'carbon:chart-line',
})

const hasData = computed(
  () =>
    (props.segments?.length ?? 0) > 0 ||
    (props.data?.length ?? 0) > 0,
)
</script>

<template>
  <div class="tfo-trend-graph">
    <div
      v-if="title"
      class="tfo-trend-graph__title"
    >
      {{ title }}
    </div>
    <TfoEmptyState
      v-if="!hasData"
      :title="emptyTitle"
      :icon="emptyIcon"
    />
    <div
      v-else
      class="tfo-trend-graph__box"
    >
      <TfoVolumeBars
        :data="data"
        :segments="segments"
        :timestamps="timestamps"
        :value-label="valueLabel"
        :unit-label="unitLabel"
        :color="color"
        :axis-start-ms="axisStartMs"
        :axis-end-ms="axisEndMs"
        :height="height"
        rich-tooltip
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.tfo-trend-graph {
  &__title {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--text-tertiary);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 8px;
  }

  // Framed surface (Uptime .response-trend-box reference): no clipping so the
  // hover tooltip floats free; bottom padding keeps x-axis ticks uncrowded.
  &__box {
    position: relative;
    overflow: visible;
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 14px 16px 24px;
    background: var(--bg-card);
  }
}
</style>
