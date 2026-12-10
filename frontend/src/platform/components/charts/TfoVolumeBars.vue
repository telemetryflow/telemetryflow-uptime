<script setup lang="ts">
// TfoVolumeBars — compact volume bar chart for datatable cells (the "volume"
// column look from Logs Patterns). Renders a mini SVG bar histogram + a dashed
// peak line + a short peak label. Reusable across Logs volume, Metrics trend, …
// In "detail" mode (a time axis via axisStartMs/axisEndMs) it also supports
// per-bar colors and a rich hover tooltip (yyyy-mm-dd hh:mm:ss + dashed divider
// + key:value) matching the standard TFO chart tooltip.
import { computed, nextTick, ref, watch } from "vue";

interface Props {
  /** Per-bucket values (histogram). */
  data?: number[];
  /** Per-bar stacked segments (bottom→top). When provided (non-empty), the chart
   *  renders stacked bars instead of the single-value `data` bars. */
  segments?: { value: number; color: string; label?: string }[][];
  /** Bar color (single, when `colors` is not provided). */
  color?: string;
  /** Per-bar colors (index-aligned with `data`) — overrides `color` per bar. */
  colors?: string[];
  /** Unit word used in each bar's tooltip (e.g. "logs", "ms"). */
  unitLabel?: string;
  /** Tooltip key label in detail mode (e.g. "Response Time"). */
  valueLabel?: string;
  /** Per-bar epoch-ms timestamps (index-aligned) — tooltip header in detail mode. */
  timestamps?: number[];
  width?: number;
  height?: number;
  /** When both set, a time x-axis (HH:mm ticks) renders under the bars — used
   *  by the Metric Detail panel; omitted for the compact table cell. */
  axisStartMs?: number;
  axisEndMs?: number;
  /** Enable the rich TFO hover tooltip (yyyy-mm-dd hh:mm:ss + dashed divider +
   *  key:value) in compact/table-cell mode, without needing a time axis. */
  richTooltip?: boolean;
  /** Show the trailing peak-magnitude label next to the bars. Default true
   *  (the Logs Patterns look). Set false when the cell already shows its own
   *  value next to the bars, to avoid a duplicate number. */
  showPeakLabel?: boolean;
}
const props = withDefaults(defineProps<Props>(), {
  data: () => [],
  color: "#3b82f6",
  unitLabel: "",
  valueLabel: "",
  width: 120,
  height: 38,
  richTooltip: false,
  showPeakLabel: true,
});

// Stacked mode is active when non-empty per-bar segments are supplied.
const stacked = computed(() => !!props.segments && props.segments.length > 0);
// Number of bars in the chart — segments in stacked mode, else `data`.
const barCount = computed(() => (stacked.value ? props.segments!.length : props.data.length));

const showAxis = computed(
  () => props.axisStartMs != null && props.axisEndMs != null && props.axisEndMs > props.axisStartMs,
);
// Rich tooltip renders when a time axis is present OR when the caller opts in
// via `richTooltip` (e.g. Logs Patterns table cells). Native <title> is
// suppressed whenever the rich tooltip is active.
const richMode = computed(() => showAxis.value || props.richTooltip);
const pad = (n: number) => String(n).padStart(2, "0");
const axisTicks = computed(() => {
  if (!showAxis.value) return [] as string[];
  const start = props.axisStartMs as number;
  const end = props.axisEndMs as number;
  const span = end - start;
  const wide = span > 24 * 3600 * 1000;
  const fmt = (ms: number) => {
    const d = new Date(ms);
    const t = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    return wide ? `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${t}` : t;
  };
  const N = 5;
  return Array.from({ length: N }, (_, i) => fmt(start + (span * i) / (N - 1)));
});

const GAP = 1;
const PEAK_Y = 6;

const max = computed(() => Math.max(...props.data, 1));
const barW = computed(() =>
  barCount.value
    ? (props.width - GAP * (barCount.value - 1)) / barCount.value
    : 0,
);

const bars = computed(() =>
  props.data.map((v, i) => {
    const barH = Math.max((v / max.value) * (props.height - PEAK_Y - 1), v > 0 ? 1.5 : 0);
    return {
      i,
      x: i * (barW.value + GAP),
      y: props.height - barH,
      h: barH,
      v,
      fill: props.colors?.[i] ?? props.color,
    };
  }),
);

// ── Stacked mode ────────────────────────────────────────────────────────────
// Per-bar total (sum of segment values) and the max total across all bars.
const barTotals = computed(() =>
  (props.segments ?? []).map((segs) => segs.reduce((sum, s) => sum + s.value, 0)),
);
const maxTotal = computed(() => Math.max(...barTotals.value, 1));
// Each bar → an array of stacked <rect> geometries built bottom-up.
const stackedBars = computed(() =>
  (props.segments ?? []).map((segs, i) => {
    const x = i * (barW.value + GAP);
    let y = props.height; // accumulate upward from the bottom
    const rects = segs
      .map((seg) => {
        if (seg.value <= 0) return null;
        const h = (seg.value / maxTotal.value) * (props.height - PEAK_Y - 1);
        y -= h;
        return { y, h, fill: seg.color };
      })
      .filter((r): r is { y: number; h: number; fill: string } => r !== null);
    return { i, x, rects };
  }),
);

// Readable label: B/M/K for large magnitudes, thousands-separated integers, and
// at most 2 decimals for small fractional values (never a raw 20.21051786…).
function formatShort(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${parseFloat((n / 1_000_000_000).toFixed(1))}B`;
  if (abs >= 1_000_000) return `${parseFloat((n / 1_000_000).toFixed(1))}M`;
  if (abs >= 1_000) return `${parseFloat((n / 1_000).toFixed(1))}K`;
  if (Number.isInteger(n)) return n.toLocaleString("en-US");
  return String(parseFloat(n.toFixed(2)));
}
const peakLabel = computed(() => formatShort(stacked.value ? maxTotal.value : max.value));

// ── Detail-mode rich tooltip ────────────────────────────────────────────────
function barTimestamp(i: number): number | null {
  if (props.timestamps && props.timestamps[i] != null) return props.timestamps[i];
  if (showAxis.value) {
    const s = props.axisStartMs as number;
    const e = props.axisEndMs as number;
    const n = barCount.value;
    return n > 1 ? s + ((e - s) * i) / (n - 1) : s;
  }
  return null;
}
function fmtFull(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// cx/cy are VIEWPORT coordinates (clientX/clientY) so the tooltip can be
// position:fixed and escape any ancestor overflow clipping (table cell, section
// box, drawer) — it always renders on the front-most layer.
const hover = ref<{ idx: number; cx: number; cy: number } | null>(null);
function onMove(e: MouseEvent) {
  if (!richMode.value || !barCount.value) return;
  const rect = (e.currentTarget as SVGElement).getBoundingClientRect();
  const x = e.clientX - rect.left;
  const idx = Math.min(
    barCount.value - 1,
    Math.max(0, Math.floor((x / rect.width) * barCount.value)),
  );
  hover.value = { idx, cx: e.clientX, cy: e.clientY };
}
function onLeave() {
  hover.value = null;
}

interface TooltipRow {
  color: string;
  key: string;
  value: string;
}
const tooltip = computed<{ cx: number; cy: number; time: string | null; rows: TooltipRow[] } | null>(() => {
  if (!richMode.value || !hover.value) return null;
  const i = hover.value.idx;
  const ts = barTimestamp(i);
  const time = ts != null ? fmtFull(ts) : null;
  const cx = hover.value.cx;
  const cy = hover.value.cy;
  if (stacked.value) {
    const segs = props.segments?.[i];
    if (!segs) return null;
    const rows: TooltipRow[] = segs.map((seg) => ({
      color: seg.color,
      key: seg.label || props.unitLabel || "Value",
      value: `${formatShort(seg.value)}${props.unitLabel ? ` ${props.unitLabel}` : ""}`,
    }));
    return { cx, cy, time, rows };
  }
  return {
    cx,
    cy,
    time,
    rows: [
      {
        color: props.colors?.[i] ?? props.color,
        key: props.valueLabel || props.unitLabel || "Value",
        value: `${formatShort(props.data[i])}${props.unitLabel ? ` ${props.unitLabel}` : ""}`,
      },
    ],
  };
});

// ── Viewport-clamped tooltip placement ───────────────────────────────────────
// The tooltip is position:fixed (teleported to <body>) at the cursor. By
// default it sits down-right of the pointer (+OFFSET,+OFFSET); when that would
// push it past the viewport's right/bottom edge it FLIPS to the left/above the
// cursor, and is finally clamped to a small margin so it never overflows any
// edge. Requires measuring the rendered box, so it runs after nextTick.
const TIP_OFFSET = 14;
const TIP_MARGIN = 8;
const tipEl = ref<HTMLElement | null>(null);
const tipPos = ref<{ left: number; top: number }>({ left: 0, top: 0 });

function clampTooltip(cx: number, cy: number) {
  const w = tipEl.value?.offsetWidth ?? 0;
  const h = tipEl.value?.offsetHeight ?? 0;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // Horizontal: prefer right of cursor; flip left if it would overflow right.
  let left = cx + TIP_OFFSET;
  if (left + w > vw - TIP_MARGIN) left = cx - TIP_OFFSET - w;
  left = Math.max(TIP_MARGIN, Math.min(left, vw - w - TIP_MARGIN));
  // Vertical: prefer below cursor; flip above if it would overflow bottom.
  let top = cy + TIP_OFFSET;
  if (top + h > vh - TIP_MARGIN) top = cy - TIP_OFFSET - h;
  top = Math.max(TIP_MARGIN, Math.min(top, vh - h - TIP_MARGIN));
  tipPos.value = { left, top };
}

// Re-place the tooltip whenever its content/cursor changes. Set a provisional
// down-right position immediately (avoids a stale-position flash), then measure
// the freshly-rendered box on nextTick and clamp/flip it against the viewport.
watch(
  tooltip,
  (t) => {
    if (!t) return;
    tipPos.value = { left: t.cx + TIP_OFFSET, top: t.cy + TIP_OFFSET };
    nextTick(() => {
      if (tooltip.value) clampTooltip(tooltip.value.cx, tooltip.value.cy);
    });
  },
  { flush: "post" },
);
</script>

<template>
  <span v-if="!barCount" class="no-data-text">—</span>
  <div v-else class="dd-bar-chart">
    <div class="dd-bar-main">
      <svg
        class="dd-bar-svg"
        :viewBox="`0 0 ${width} ${height}`"
        :style="{ height: `${height}px` }"
        preserveAspectRatio="none"
        @mousemove="onMove"
        @mouseleave="onLeave"
      >
        <!-- Stacked mode: one <rect> per segment, stacked bottom-up. -->
        <template v-if="stacked">
          <g v-for="bar in stackedBars" :key="bar.i">
            <rect :x="bar.x" y="0" :width="barW" :height="height" fill="transparent" />
            <rect
              v-for="(seg, si) in bar.rects"
              :key="si"
              :x="bar.x"
              :y="seg.y"
              :width="barW"
              :height="seg.h"
              :fill="seg.fill"
              rx="0.5"
              class="bar-rect"
            />
          </g>
        </template>
        <!-- Single-value mode (default). -->
        <g v-for="bar in bars" v-else :key="bar.i">
          <rect :x="bar.x" y="0" :width="barW" :height="height" fill="transparent" />
          <rect
            :x="bar.x"
            :y="bar.y"
            :width="barW"
            :height="bar.h"
            :fill="bar.v > 0 ? bar.fill : 'transparent'"
            rx="0.5"
            class="bar-rect"
          />
          <title v-if="!richMode">{{ bar.v.toLocaleString() }}{{ unitLabel ? ` ${unitLabel}` : "" }}</title>
        </g>
        <line
          :x1="0"
          :y1="PEAK_Y"
          :x2="width"
          :y2="PEAK_Y"
          stroke-width="1"
          stroke-dasharray="4,3"
          class="peak-line"
        />
      </svg>

      <!-- Rich TFO tooltip (detail mode only). Teleported to <body> so the
           position:fixed viewport coords (clientX/clientY) are honoured
           verbatim — otherwise a transformed ancestor (drawer/panel with a
           CSS transform) becomes the containing block for position:fixed and
           pins the tooltip to a fixed corner instead of following the cursor. -->
      <Teleport to="body">
        <div
          v-if="tooltip"
          ref="tipEl"
          class="ddv-tooltip"
          :style="{ left: `${tipPos.left}px`, top: `${tipPos.top}px` }"
        >
          <div v-if="tooltip.time" class="tfo-chart-tooltip-title">{{ tooltip.time }}</div>
          <div class="tfo-chart-tooltip-divider" />
          <div
            v-for="(row, ri) in tooltip.rows"
            :key="ri"
            class="ddv-tooltip__row"
          >
            <span class="ddv-tooltip__dot" :style="{ background: row.color }" />
            <span class="ddv-tooltip__key">{{ row.key }}</span>
            <span class="ddv-tooltip__val">{{ row.value }}</span>
          </div>
        </div>
      </Teleport>

      <div v-if="showAxis" class="dd-bar-axis">
        <span v-for="(tick, i) in axisTicks" :key="i">{{ tick }}</span>
      </div>
    </div>
    <span v-if="showPeakLabel" class="peak-label">{{ peakLabel }}</span>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-volume-bars.scss"></style>
