<script setup lang="ts">
// TfoCountBadge — the GLOBAL colorful "count" tag for datatable headers
// (e.g. "112 providers", "41 services"). Picks a stable hue from the global
// 100-color rotation (SERIES_COLORS) seeded by the table title, with
// auto-contrast text so it stays legible in both light and dark themes.
import { computed } from 'vue'
import { SERIES_COLORS } from '@/platform/charts/chart-colors'

// Perceived luminance (0–255) of a #rrggbb color.
function luminance(hex: string): number {
  const c = hex.replace('#', '')
  return (
    0.299 * parseInt(c.slice(0, 2), 16) +
    0.587 * parseInt(c.slice(2, 4), 16) +
    0.114 * parseInt(c.slice(4, 6), 16)
  )
}

// Mid-tone subset of the global palette: not too pale (unreadable on a light
// tint) and not too dark (unreadable on a dark tint), so the SOFT tinted badge
// stays legible + colorful in BOTH light and dark modes.
const MID_COLORS = SERIES_COLORS.filter((c) => {
  const l = luminance(c)
  return l >= 110 && l <= 172
})

interface Props {
  /** The number to display. */
  count: number | string
  /** Trailing label, e.g. "providers". */
  label?: string
  /** Seed for the color rotation (defaults to the label). Pass the table title
   *  so each table gets a distinct-but-stable hue. */
  seed?: string
}
const props = withDefaults(defineProps<Props>(), { label: '', seed: '' })

function hashString(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i)
    h |= 0
  }
  return Math.abs(h)
}
const color = computed(
  () =>
    MID_COLORS[
      hashString(props.seed || props.label || 'count') % MID_COLORS.length
    ],
)
function hexToRgba(hex: string, a: number): string {
  const c = hex.replace('#', '')
  const r = parseInt(c.slice(0, 2), 16)
  const g = parseInt(c.slice(2, 4), 16)
  const b = parseInt(c.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${a})`
}
// Soft tinted pill (not a strong solid fill): subtle hue background + the hue as
// text + a soft border — proper and legible in both light and dark themes.
const style = computed(() => ({
  background: hexToRgba(color.value, 0.16),
  color: color.value,
  border: `1px solid ${hexToRgba(color.value, 0.4)}`,
}))

// Format numeric counts with thousands separators (e.g. 1,234) so large row
// counts stay readable. Non-numeric values pass through untouched.
const displayCount = computed(() => {
  const n = typeof props.count === 'number' ? props.count : Number(props.count)
  return Number.isFinite(n) ? n.toLocaleString('en-US') : String(props.count)
})
</script>

<template>
  <span
    class="tfo-count-badge"
    :style="style"
  >{{ displayCount }}<template v-if="label">&nbsp;{{ label }}</template></span>
</template>

<style scoped src="@/platform/styles/components/_tfo-count-badge.scss"></style>
