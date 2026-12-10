<script setup lang="ts">
// TfoChart — ECharts wrapper with TFO brand theming + 100-color rotation.
// Now includes: toggle-bar + sq-bar (query bar) + zoom timeframe badge.
// Tooltip renders as a TABLE (per v1.x): Time header + colored series rows.
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import VChart from 'vue-echarts'
import type { EChartsOption } from 'echarts'
import { useLayoutStore } from '@/platform/stores/layout'
import { useTimeRangeStore } from '@/platform/stores/time-range'
import { useHoverSyncStore } from '@/platform/stores/hover-sync'
import { useAppStore } from '@/store/app'
import { SERIES_COLORS } from '@/platform/charts/chart-colors'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'
import TfoQueryEditor, { type QueryRow } from '@/platform/components/charts/TfoQueryEditor.vue'
import { formatCompactNumber, humanAxisFormatter } from '@/utils/format'
import { tfoTooltipContainer, tfoTooltipHtml } from '@/platform/utils/tfoEChartsTooltip'
import type { Alert } from '@/types'
import {
  buildAlertMarkLine,
  buildAlertTooltipHtml,
} from '@/platform/components/charts/useAlertAnnotations'

// Human-readable y-axis: the formatter is chosen from the chart's unit so axis
// labels read cleanly (1.2k / 3.4 GB / 420ms / 45%) instead of raw long numbers.
// `humanAxisFormatter` is the GLOBAL single source of truth (@/utils/format) —
// the same one the legend-panel stats use, so axis + tooltip + legend match.

// Tooltip VALUE formatter — the SAME formatter the y-axis uses, so a point's
// tooltip value always reads exactly like its axis (small values <1 keep up to
// 4 significant digits, <0.001 go scientific — formatCompactNumber collapsed
// them to "0.00"/"0" and lost the data).
function humanValueFormatter(unit?: string): (v: number) => string {
  return humanAxisFormatter(unit)
}

// Add the formatter to an existing yAxis (single or array) only where the caller
// hasn't already set one — never fabricate a yAxis (keeps pie/gauge charts safe).
// Standard, refined y-axis gridlines applied to EVERY graph (unless the caller
// set their own) — soft dashed slate lines at low opacity read clearly in both
// light and dark without the harsh solid default. Single source of truth so all
// TFO graphs look consistent.
const STANDARD_Y_SPLIT_LINE = {
  show: true,
  lineStyle: { color: 'rgba(148, 163, 184, 0.16)', width: 1, type: 'dashed' as const },
}

// Timezone-aware timestamp formatter — uses Intl.DateTimeFormat with the
// timezone selected in the time-pill. Falls back to local time on error.
function fmtTz(ts: number, tz: string): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hour12: false,
    }).formatToParts(new Date(ts))
    const p: Record<string, string> = {}
    parts.forEach(({ type, value }) => { p[type] = value })
    return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`
  } catch {
    const d = new Date(ts)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  }
}

// Standard TFO axis-tooltip: full `yyyy-mm-dd hh:mm:ss` header + dashed axis
// pointer + colored key:value rows. Single source of truth so every TFO graph's
// tooltip reads the same. `tz`/`unit`/`maxRows` are captured per-render.
function buildStdAxisTooltip(
  isDark: boolean,
  tz: string,
  unit: string | undefined,
  maxRows: number | undefined,
): Record<string, unknown> {
  return {
    trigger: 'axis',
    ...tfoTooltipContainer(),
    confine: true,
    // Follow the cursor: place the tooltip just down-right of the pointed (x,y)
    // instead of echarts' default corner placement (global TFO tooltip behavior).
    position: (point: number[]) => [point[0] + 14, point[1] + 14],
    axisPointer: {
      type: 'line',
      lineStyle: { color: isDark ? 'rgba(148,163,184,0.4)' : 'rgba(100,116,139,0.5)', width: 1, type: 'dashed' },
      label: { show: false }, snap: true,
    },
    formatter: (params: unknown) => {
      const arr = Array.isArray(params) ? params : [params]
      if (arr.length === 0) return ''
      const first = arr[0] as { axisValue?: string; seriesName?: string; value?: number | (number | string)[] }
      const unitSuffix = unit ? ` ${unit}` : ''
      let timeStr = first.axisValue || ''
      const ts = Number(first.axisValue)
      if (!isNaN(ts) && ts > 1000000000) {
        timeStr = fmtTz(ts, tz)
      }
      // Plain-value series on an axis trigger carry no axisValue (no
      // category/time axis) — the header would render empty. Fall back to
      // the first series name so the TFO header is never blank.
      if (!timeStr) {
        timeStr = first.seriesName || ''
      }
      const valueFmt = humanValueFormatter(unit)
      const rows = arr.map((p: unknown) => {
        const item = p as { color?: string; seriesName?: string; value?: number | (number | string)[] }
        const val = Array.isArray(item.value) ? item.value[item.value.length - 1] : item.value
        // Same formatter as the y-axis: large values compact (1.2k / 3.4M),
        // small decimals keep significant digits, <0.001 go scientific.
        const formatted =
          typeof val === 'number' && isFinite(val)
            ? valueFmt(val)
            : String(val ?? '')
        return {
          label: item.seriesName || '',
          value: `${formatted}${unitSuffix}`,
          swatch: item.color || '#3b82f6',
        }
      })
      return tfoTooltipHtml({ title: timeStr, rows, maxRows })
    },
  }
}

// Standard TFO item-tooltip: same bold-title + dashed-divider + key:value rows
// as the axis variant, but for item-trigger charts (pie/donut/scatter/heatmap)
// where there is no axisValue to read. Single source of truth so every TFO
// graph's tooltip reads the same regardless of chart family.
//   pie/donut → title = segment name, rows = Value + Percent
//   scatter/heatmap → title = (x, y) coords, row = series value + seriesName
function buildStdItemTooltip(
  unit: string | undefined,
  maxRows: number | undefined,
): Record<string, unknown> {
  return {
    trigger: 'item',
    ...tfoTooltipContainer(),
    confine: true,
    // Follow the cursor — same placement rule as the axis variant.
    position: (point: number[]) => [point[0] + 14, point[1] + 14],
    formatter: (param: unknown) => {
      const item = param as {
        name?: string
        seriesName?: string
        value?: number | (number | string)[]
        percent?: number
        color?: string
      }
      const unitSuffix = unit ? ` ${unit}` : ''
      const valueFmt = humanValueFormatter(unit)
      const val = item.value
      // pie / donut: ECharts sets `percent` and a scalar value.
      if (typeof item.percent === 'number' && !Array.isArray(val)) {
        const num = typeof val === 'number' ? val : Number(val)
        const formatted = isFinite(num) ? valueFmt(num) : String(val ?? '')
        return tfoTooltipHtml({
          title: item.name || '',
          rows: [
            { label: 'Value', value: `${formatted}${unitSuffix}`, swatch: item.color },
            { label: 'Percent', value: `${item.percent.toFixed(1)}%` },
          ],
          maxRows,
        })
      }
      // scatter / heatmap: value is an array [x, y, ...] — title shows the
      // coordinates, the row shows the series value (last array element).
      if (Array.isArray(val)) {
        const coords = val.slice(0, 2).map((v) =>
          typeof v === 'number' && isFinite(v) ? valueFmt(v) : String(v),
        )
        const last = val[val.length - 1]
        const formatted =
          typeof last === 'number' && isFinite(last) ? valueFmt(last) : String(last ?? '')
        return tfoTooltipHtml({
          title: `(${coords.join(', ')})`,
          rows: [
            {
              label: item.seriesName || 'value',
              value: `${formatted}${unitSuffix}`,
              swatch: item.color,
            },
          ],
          maxRows,
        })
      }
      // Defensive single-value fallback (e.g. gauge-style items).
      const num = typeof val === 'number' ? val : Number(val)
      const formatted = isFinite(num) ? valueFmt(num) : String(val ?? '')
      return tfoTooltipHtml({
        title: item.name || item.seriesName || '',
        rows: [{ label: 'Value', value: `${formatted}${unitSuffix}`, swatch: item.color }],
        maxRows,
      })
    },
  }
}

// ECharts series types that hover per-item (no axis to snap to). When a chart
// only contains these types, the standard axis tooltip's `axisValue` is empty
// so we must use the item tooltip variant.
const ITEM_TRIGGER_TYPES = new Set(['pie', 'scatter', 'heatmap'])

function isItemTriggerSeries(series: unknown): boolean {
  if (!Array.isArray(series)) return false
  return series.some((s) => {
    const ser = s as Record<string, unknown> | null | undefined
    return typeof ser?.type === 'string' && ITEM_TRIGGER_TYPES.has(ser.type)
  })
}

// Resolve the final tooltip:
//   • No caller tooltip → use the standard one matching the chart family
//     (axis for line/bar/time, item for pie/scatter/heatmap) so every chart
//     gets the TFO tooltip standard instead of nothing.
//   • Caller tooltip that is `trigger:'axis'` but has NO formatter → merge the
//     standard container + datetime formatter in (so the header stays global).
//   • Any other caller tooltip (item-trigger or one with its own formatter,
//     e.g. scatter/heatmap with a custom formatter) is left exactly as the
//     caller set it.
function resolveTooltip(
  callerTooltip: unknown,
  stdAxis: Record<string, unknown>,
  stdItem: Record<string, unknown>,
  series: unknown,
): Record<string, unknown> {
  if (!callerTooltip || typeof callerTooltip !== 'object') {
    return isItemTriggerSeries(series) ? stdItem : stdAxis
  }
  const t = callerTooltip as Record<string, unknown>
  const isAxis = t.trigger === undefined || t.trigger === 'axis'
  if (isAxis && t.formatter === undefined) {
    // Caller wins on its own keys; stdAxis fills in container + formatter + axisPointer.
    return { ...stdAxis, ...t, formatter: stdAxis.formatter }
  }
  // Item-trigger WITHOUT its own formatter: stdItem supplies the TFO container
  // + standard rows (title + dashed divider + key:value).
  if (!isAxis && t.formatter === undefined) {
    return { ...stdItem, ...t, formatter: stdItem.formatter }
  }
  // Caller supplies its OWN formatter (item- or axis-trigger, e.g. a custom
  // per-series tooltip): keep the caller's trigger + formatter, but STILL wrap it
  // in the standard TFO tooltip CONTAINER styling (background / border / textStyle
  // / extraCssText / padding) so custom tooltips look like the TFO tooltip instead
  // of ECharts' unstyled default box. Caller keys win over the container.
  const std = isAxis ? stdAxis : stdItem
  return { ...std, ...t }
}

// Inject min/max on xAxis when type === 'time' so the chart always spans
// exactly the global time range from the time-pill / auto-refresh bar, plus a
// timezone-aware axisLabel.formatter. ALL x-axis types (time/category/value/log)
// additionally get the global anti-overlap + typography standard (hideOverlap,
// 10px muted labels, auto category interval) so labels never stack/collide.
function withTimeRangeXAxis(xAxis: unknown, from: Date, to: Date, tz: string): unknown {
  const applyMinMax = (ax: Record<string, unknown>) => {
    const result = { ...ax }
    // Ensure a mutable axisLabel on EVERY x-axis (time/category/value/log) so the
    // global anti-overlap + typography standard below always applies. This is what
    // stops x-axis labels stacking/colliding across ALL TFO charts, not just time.
    if (!result.axisLabel) result.axisLabel = {}
    const axisLabel = { ...(result.axisLabel as Record<string, unknown>) }

    // Time-axis specifics: pin min/max to the global range + tz-aware formatter.
    if (ax.type === 'time') {
      if (result.min === undefined) result.min = from.getTime()
      if (result.max === undefined) result.max = to.getTime()
      const rangeMs = to.getTime() - from.getTime()
      const isWide = rangeMs > 24 * 60 * 60 * 1000
      // Medium ranges (>30m): drop SECONDS too so the label is just "HH:mm"
      // (5 chars) instead of "HH:mm:ss" (8). Only sub-30-minute windows keep
      // second precision, where seconds actually distinguish adjacent ticks.
      const isMedium = rangeMs > 30 * 60 * 1000 && !isWide
      if (axisLabel.formatter === undefined) {
        const safeZone = tz || 'UTC'
        axisLabel.formatter = (value: number) => {
          try {
            const parts = new Intl.DateTimeFormat('en-CA', {
              timeZone: safeZone,
              year: 'numeric', month: '2-digit', day: '2-digit',
              hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
            }).formatToParts(new Date(value))
            const p: Record<string, string> = {}
            parts.forEach(({ type, value: v }) => { p[type] = v })
            // Wide ranges (>24h): drop the redundant year + seconds so the
            // label is ~half as wide (e.g. "09-22 04:00" vs "2026-09-22
            // 04:00:00"). Full-width datetime labels collide on compact charts
            // even with hideOverlap; the shorter form + hideOverlap never stack.
            if (isWide) return `${p.month}-${p.day} ${p.hour}:${p.minute}`
            // Medium ranges: "HH:mm". Narrow (<30m): keep "HH:mm:ss".
            if (isMedium) return `${p.hour}:${p.minute}`
            return `${p.hour}:${p.minute}:${p.second}`
          } catch { return fmtTz(value, 'UTC') }
        }
      }
      // DENSITY CAP (the key fix): a bare time axis lets ECharts generate many
      // candidate ticks; hideOverlap then only HIDES colliders but keeps the
      // wide endpoints, which still read as crammed ("mepet") on a narrow chart
      // (e.g. AUD 2-col grid). Capping splitNumber to ~5 makes ECharts emit
      // only a handful of evenly-spaced ticks, so labels are physically far
      // apart on any width. Only when the caller hasn't pinned it.
      if (result.splitNumber === undefined) result.splitNumber = 5
    }

    // GLOBAL STANDARD axis-label typography (matches TRC10005): 10px, muted.
    if (axisLabel.fontSize === undefined) axisLabel.fontSize = 10
    if (axisLabel.color === undefined) axisLabel.color = '#94a3b8'
    // Small breathing room between the axis line and the label text.
    if (axisLabel.margin === undefined) axisLabel.margin = 10
    // Anti-overlap on EVERY x-axis type. ECharts drops colliding labels, keeping
    // evenly-spaced ticks across the range so labels never stack on compact/narrow
    // charts. For category axes also auto-thin the tick interval.
    // EXCEPTION: when the caller has explicitly taken control of label DENSITY via
    // an `interval` (e.g. `interval: 0` + `rotate` on a rotated category axis to
    // force-show EVERY label), do NOT layer `hideOverlap` on top — it could hide
    // labels the caller intentionally forced. Time axes (no `interval`) still get it.
    if (axisLabel.hideOverlap === undefined && axisLabel.interval === undefined) {
      axisLabel.hideOverlap = true
    }
    if (ax.type === 'category' && axisLabel.interval === undefined) {
      axisLabel.interval = 'auto'
    }
    result.axisLabel = axisLabel
    return result
  }
  return Array.isArray(xAxis)
    ? xAxis.map((a) => applyMinMax(a as Record<string, unknown>))
    : applyMinMax(xAxis as Record<string, unknown>)
}

function withHumanYAxis(yAxis: unknown, unit?: string): unknown {
  const fmt = humanAxisFormatter(unit)
  const apply = (ax: Record<string, unknown> | undefined) => {
    const base = ax || {}
    const axisType = base.type as string | undefined
    const axisLabel = { ...((base.axisLabel as object) || {}) } as Record<string, unknown>
    // Numeric human formatter applies to VALUE/LOG/TIME axes only — NEVER to a
    // category axis, whose labels are strings (e.g. latency buckets "5ms"/"10ms"
    // on the TRC10006 heatmap). Formatting those as numbers renders every label
    // as "0". Category axes keep their raw labels.
    if (axisLabel.formatter === undefined && axisType !== 'category') {
      axisLabel.formatter = fmt
    }
    // GLOBAL STANDARD axis-label typography (matches TRC10005): 10px, muted.
    if (axisLabel.fontSize === undefined) axisLabel.fontSize = 10
    if (axisLabel.color === undefined) axisLabel.color = '#94a3b8'
    // Standardize gridlines only when the caller hasn't customized them.
    const splitLine =
      base.splitLine !== undefined ? base.splitLine : STANDARD_Y_SPLIT_LINE
    // Show the unit as the y-axis name at the top-right (only for value/time
    // axes, NOT category — and only when the caller hasn't set one already).
    const shouldAddName = !base.name && unit && axisType !== 'category'
    return {
      ...base,
      ...(shouldAddName
        ? {
            name: unit,
            nameLocation: 'end' as const,
            nameGap: 8,
            nameTextStyle: { color: '#94a3b8', fontSize: 10, padding: [0, 0, 4, 0] },
          }
        : {}),
      axisLabel,
      splitLine,
    }
  }
  return Array.isArray(yAxis)
    ? yAxis.map((a) => apply(a as Record<string, unknown>))
    : apply(yAxis as Record<string, unknown>)
}

// Reference series styling from the HOM10005–HOM10008 home charts, applied to
// EVERY line/bar series (circle value-point markers, smooth lines, focus
// emphasis with a white marker border) unless the caller already set them — so
// all TFO graphs render with one identical, polished look. The GLOBAL standard.
const STANDARD_EMPHASIS = {
  focus: 'series' as const,
  itemStyle: { borderWidth: 2, borderColor: '#fff' },
}
function withStandardSeries(series: unknown, forceSymbols: boolean): unknown {
  if (!Array.isArray(series)) return series
  return series.map((s) => {
    const ser = { ...((s as Record<string, unknown>) || {}) }
    if (ser.type !== 'line' && ser.type !== 'bar') return ser
    if (ser.type === 'line' && ser.smooth === undefined) ser.smooth = true
    // TFO STANDARD (mandatory): bridge gaps in sparse time-series. Monitoring
    // series (esp. k8s namespace/pod/node metrics) report at irregular intervals,
    // so once aligned to a shared time axis they carry null buckets. ECharts
    // defaults `connectNulls:false`, which — combined with the forced value points
    // below — renders those series as isolated dots with no connecting line
    // ("grafik hanya titik"). Connect across nulls by default (Grafana-style) so
    // every line/area graph draws a continuous trend; a caller may still opt out.
    if (ser.type === 'line' && ser.connectNulls === undefined) ser.connectNulls = true
    // TFO STANDARD (mandatory): every full-size line / line-area graph MUST render
    // its value points ("titik"). On full graphs we FORCE symbols on — overriding
    // any caller `showSymbol:false` / `symbol:'none'` — so no line/area chart in the
    // inventory renders as a bare line. The compact tier (sparkline/mini/tiny) opts
    // out via `compact` (forceSymbols=false) so dense sparklines stay clean.
    if (ser.type === 'line' && forceSymbols) {
      ser.showSymbol = true
      if (ser.symbol === undefined || ser.symbol === 'none') ser.symbol = 'circle'
      // PERF: forcing points on used to slow dense line/area charts (a symbol per
      // data point + per-point hit-testing). Keep the "titik" visible but cheap:
      //   • showAllSymbol:'auto' → only paint non-overlapping markers (sparse shows
      //     all points, dense thins them) instead of every single one.
      //   • sampling:'lttb'      → downsample dense series to ~viewport resolution
      //     before render (near-identical shape, far fewer draw ops).
      if (ser.showAllSymbol === undefined) ser.showAllSymbol = 'auto'
      if (ser.sampling === undefined) ser.sampling = 'lttb'
    }
    if (ser.showSymbol === undefined) ser.showSymbol = true
    if (ser.symbol === undefined) ser.symbol = 'circle'
    if (ser.symbolSize === undefined) ser.symbolSize = 5
    if (ser.emphasis === undefined) ser.emphasis = STANDARD_EMPHASIS
    return ser
  })
}

// Convert line/bar/area-capable series to the toolbar-selected display type.
// Only touches series that are already line/bar (i.e. timeseries charts) —
// scatter, heatmap, pie, etc. are left untouched so the toggle is a no-op there.
//   line         → type:'line', no areaStyle
//   area         → type:'line' + areaStyle (uses series color when empty)
//   bar          → type:'bar', no areaStyle (grouped/side-by-side if multi-series)
//   stacked-bar  → type:'bar' + stack:'total' so multi-series bars stack
function applyDisplayType(series: unknown, displayType?: string): unknown {
  if (!Array.isArray(series) || !displayType) return series
  return series.map((s) => {
    const ser = { ...((s as Record<string, unknown>) || {}) }
    if (ser.type !== 'line' && ser.type !== 'bar') return ser
    if (displayType === 'bar' || displayType === 'stacked-bar') {
      ser.type = 'bar'
      delete ser.areaStyle
      delete ser.smooth
      // Only the stacked-bar toggle introduces a stack group, and only when the
      // caller hasn't already set one — so a chart that stacks by its own option
      // (e.g. the logs volume chart's `stack:'volume'`) keeps stacking under the
      // plain `bar` toggle, and nothing here un-stacks it. applyDisplayType runs
      // on the pristine caller option each render, so switching back to `bar`
      // naturally drops the 'total' stack this branch adds.
      if (displayType === 'stacked-bar' && ser.stack === undefined) {
        ser.stack = 'total'
      }
    } else if (displayType === 'area') {
      ser.type = 'line'
      if (ser.areaStyle === undefined) ser.areaStyle = { opacity: 0.18 }
    } else {
      // line
      ser.type = 'line'
      delete ser.areaStyle
    }
    return ser
  })
}

// ── Null/gap fill (TFO STANDARD) ──────────────────────────────────────────────
// Within a POPULATED line/bar series, replace null / undefined / NaN / '-'
// buckets with 0 so the trend renders a real point ("titik") at every slot
// instead of a hole or a bridged gap. A series with NO real value at all is left
// UNTOUCHED — the zero-baseline / empty handling owns that case, so we never
// fabricate a 0 curve where there is genuinely no data (keeps "empty = no data").
// Only line/bar (cartesian) series are touched; pie/gauge/scatter/radar/heatmap
// are returned by reference unchanged. Immutable: a series object is only cloned
// when it actually has a gap to fill.
function isGapValue(v: unknown): boolean {
  return (
    v === null ||
    v === undefined ||
    v === '-' ||
    (typeof v === 'number' && !Number.isFinite(v))
  )
}

// A datum "has a value" when its numeric slot is finite. Supports the three TFO
// shapes: plain number, [x, y] pair (time axis), and { value } object.
function pointHasValue(p: unknown): boolean {
  if (typeof p === 'number') return Number.isFinite(p)
  if (isGapValue(p)) return false
  if (Array.isArray(p)) return !isGapValue(p[p.length - 1])
  if (typeof p === 'object') {
    const val = (p as Record<string, unknown>).value
    if (Array.isArray(val)) return !isGapValue(val[val.length - 1])
    return !isGapValue(val)
  }
  return false
}

// Replace a gap datum's numeric slot with 0, preserving the x of pair/object
// shapes. Non-gap datums are returned unchanged.
function fillPoint(p: unknown): unknown {
  if (typeof p === 'number') return p
  if (isGapValue(p)) return 0
  if (Array.isArray(p)) {
    if (isGapValue(p[p.length - 1])) {
      const copy = [...p]
      copy[copy.length - 1] = 0
      return copy
    }
    return p
  }
  if (typeof p === 'object') {
    const obj = p as Record<string, unknown>
    const val = obj.value
    if (Array.isArray(val)) {
      if (isGapValue(val[val.length - 1])) {
        const v = [...val]
        v[v.length - 1] = 0
        return { ...obj, value: v }
      }
      return p
    }
    if (isGapValue(val)) return { ...obj, value: 0 }
    return p
  }
  return p
}

function fillSeriesGaps(series: unknown): unknown {
  if (!Array.isArray(series)) return series
  return series.map((s) => {
    const ser = (s as Record<string, unknown>) || {}
    if (ser.type !== 'line' && ser.type !== 'bar') return s
    const data = ser.data
    if (!Array.isArray(data) || data.length === 0) return s
    // Only fill when the series actually has at least one real value — a wholly
    // empty / all-null series stays empty (no fabricated zero curve).
    if (!data.some(pointHasValue)) return s
    // Nothing to fill → keep the original reference (avoid needless re-render).
    if (data.every(pointHasValue)) return s
    return { ...ser, data: data.map(fillPoint) }
  })
}

// ── Zero-baseline fallback (TFO STANDARD) ─────────────────────────────────────
// Every full-size line / line-area / bar chart MUST always render a series, so
// the canvas is never a blank "no data" hole. When the resolved data is empty
// we inject a single flat ZERO-baseline series spanning the global time range
// (or aligned to the category axis). Centralizes the per-view `flatSeries()`
// (views/monitoring/kubernetes/clusters.vue) / `zeroTrend()`
// (clusters-components/ClusterDetailDrawer.vue) patterns here so it applies to
// every chart instead of dozens of callers.
//
// GUARD: only line / bar (line-area = line + areaStyle) charts. pie / donut /
// scatter / gauge / heatmap / radar / graph(node) charts are NEVER touched —
// they define no cartesian xAxis and/or are not line/bar-typed, so the checks
// below leave them exactly as the caller set them.

// True when the axis is usable by an injected series: a non-empty array or a
// non-null object. An EMPTY array (`xAxis: []`) or undefined means the chart
// declares no cartesian axis — injecting a line series there makes ECharts
// throw `xAxis "0" not found` (the always-injected dataZoom references
// axisIndex 0) and the whole chart fails to render.
function hasUsableAxis(axis: unknown): boolean {
  if (Array.isArray(axis)) return axis.length > 0
  return axis != null
}

// True when the cartesian line/bar chart has no data to draw and therefore
// needs a zero baseline. Gated on a REAL axis being declared (x or y): pie /
// gauge / radar / loading-state callers that pass `{ series: [] }` with no axes
// are left untouched — fabricating a series without axes crashes the chart.
function needsZeroBaseline(
  series: unknown,
  hasCartesianAxis: boolean,
  chartType?: 'line' | 'area' | 'bar' | 'stacked-bar' | undefined,
): boolean {
  const isCartesianType =
    chartType === 'line' ||
    chartType === 'area' ||
    chartType === 'bar' ||
    chartType === 'stacked-bar'
  if (Array.isArray(series) && series.length > 0) {
    const lineOrBar = series.filter((s) => {
      const t = (s as Record<string, unknown> | null | undefined)?.type
      return t === 'line' || t === 'bar'
    })
    // Only pie/scatter/gauge/heatmap/etc series present → leave untouched.
    if (lineOrBar.length === 0) return false
    // Inject only when EVERY line/bar series is empty/absent of data.
    return lineOrBar.every((s) => {
      const data = (s as Record<string, unknown>).data
      return !Array.isArray(data) || data.length === 0
    })
  }
  // Empty `series: []` / undefined series → inject ONLY on an axis-bearing
  // cartesian chart. Never rely on the chartType default alone ('line'): a
  // caller's empty/loading option (`{ series: [] }`, no axes) must stay blank,
  // not crash (incident: infra overview ResourcesSection, 4 dead charts).
  return hasCartesianAxis
}

// Read the category labels from a `type:'category'` axis (single or array),
// so a category-axis baseline emits one zero per category (aligned to the axis).
// Works for either the x- or the y-axis (horizontal bar charts put the
// categories on the y-axis).
function categoryAxisData(axis: unknown): unknown[] | null {
  const axes = Array.isArray(axis) ? axis : [axis]
  for (const a of axes) {
    const ax = a as Record<string, unknown> | null | undefined
    if (ax && ax.type === 'category' && Array.isArray(ax.data)) return ax.data
  }
  return null
}

// Number of placeholder category slots to synthesize when a category axis is
// EMPTY and we still need to draw a zero baseline (top-N / distribution charts
// with no data). Gives the flat zero series somewhere to sit so the chart is
// never a blank canvas.
const ZERO_BASELINE_PLACEHOLDER_CATS = 6

// Fill an EMPTY `type:'category'` axis (x or y) with blank placeholder labels so
// a zero baseline has category slots to render against. No-op for populated
// categories, non-category axes, and absent axes — so it is always safe to apply.
function fillEmptyCategoryAxis(axis: unknown): unknown {
  const fill = (a: unknown): unknown => {
    const ax = a as Record<string, unknown> | null | undefined
    if (
      ax &&
      ax.type === 'category' &&
      (!Array.isArray(ax.data) || ax.data.length === 0)
    ) {
      return {
        ...ax,
        data: Array.from({ length: ZERO_BASELINE_PLACEHOLDER_CATS }, () => ''),
      }
    }
    return a
  }
  return Array.isArray(axis) ? axis.map(fill) : fill(axis)
}

// Build the flat zero-baseline series. For a category xAxis → one `0` per
// category; otherwise (time/value/absent) → ~12 evenly-spaced `[ts, 0]` points
// across the global time range (matches the reference `flatSeries()`). Honors
// the toolbar display type: bar stays bars, area keeps a faint fill.
function buildZeroBaseline(
  xAxis: unknown,
  yAxis: unknown,
  chartType: 'line' | 'area' | 'bar' | 'stacked-bar' | undefined,
  range: { start: number; end: number },
): Record<string, unknown> {
  // Categories may live on x (vertical bars/line) OR y (horizontal bars). Prefer
  // whichever axis is categorical so the zero series aligns to its slots.
  const cats = categoryAxisData(xAxis) ?? categoryAxisData(yAxis)
  let data: unknown[]
  if (cats) {
    data = cats.map(() => 0)
  } else {
    const n = 12
    const step = (range.end - range.start) / (n - 1)
    data = Array.from({ length: n }, (_, i) => [Math.round(range.start + step * i), 0])
  }
  const base: Record<string, unknown> = {
    type: chartType === 'bar' || chartType === 'stacked-bar' ? 'bar' : 'line',
    name: '',
    data,
    // Flat, quiet baseline: no markers, no hover emphasis, bridge the axis.
    silent: true,
    showSymbol: false,
    symbol: 'none',
    connectNulls: true,
    lineStyle: { color: 'rgba(148, 163, 184, 0.5)', width: 1 },
    itemStyle: { color: 'rgba(148, 163, 184, 0.5)' },
  }
  if (chartType === 'area') base.areaStyle = { opacity: 0.06 }
  return base
}

interface Props {
  option: EChartsOption
  height?: number | string
  autoresize?: boolean
  loading?: boolean
  unit?: string
  maxTooltipItems?: number
  /** Show toggle-bar + sq-bar (query editor) below chart */
  showQueryBar?: boolean
  /** Show zoom timeframe badge at bottom-right */
  showTimeBadge?: boolean
  /** Query rows for the sq-bar */
  queries?: QueryRow[]
  /** Control query editor collapse state from parent */
  queryCollapsed?: boolean
  /** Control widget properties section collapse from parent */
  widgetPropsCollapsed?: boolean
  widgetId?: string
  signal?: string
  widgetType?: string
  /** Extra Widget-Properties badges (label/value/variant) appended after the
   *  standard ID/SIGNAL/TYPE/UNIT badges. */
  extraBadges?: Array<{ label: string; value: string; variant?: string }>
  /** Toolbar-selected display type: line | area | bar | stacked-bar. Converts
   *  the series (stacked-bar also stacks multi-series into a total). */
  chartType?: 'line' | 'area' | 'bar' | 'stacked-bar'
  description?: string
  /**
   * Compact tier (sparkline / mini / tiny). When true, line series are NOT forced
   * to show value points — dense compact graphs keep their clean bare line. Full
   * graphs (default) always render mandatory data-point markers ("titik").
   */
  compact?: boolean
  /**
   * Alert instances to overlay on the chart as markLines + enriched tooltips.
   * Each alert is drawn as a vertical dashed line at its startsAt (color by
   * severity/priority) and the axis tooltip appends comprehensive context
   * (caption/tags/impacted-resources/policy/query/snapshot) when hovering near
   * an alert. Mirrors the notification webhook payload.
   */
  alerts?: Alert[]
  /**
   * Drag-to-select-time (Grafana/Datadog "zoom"): click-drag an area across a
   * TIME x-axis to set the global absolute time window (→ every chart + query
   * refetches for that range). Enabled by default on full-size time-axis charts;
   * set `false` to opt a chart out. No effect on category/pie/compact charts or
   * when the x-axis isn't a time axis. Wheel/slider zoom (visual) is unaffected.
   */
  timeBrush?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  height: 300,
  autoresize: true,
  loading: false,
  unit: '',
  maxTooltipItems: 6,
  showQueryBar: true,
  showTimeBadge: true,
  queries: () => [],
  queryCollapsed: false,
  widgetPropsCollapsed: false,
  widgetId: '',
  signal: '',
  widgetType: 'timeseries',
  chartType: 'line',
  description: '',
  compact: false,
  timeBrush: true,
})

const layoutStore = useLayoutStore()
const { resolvedTheme } = storeToRefs(layoutStore)
const timeRangeStore = useTimeRangeStore()
const { range, fromTime, toTime, timezone } = storeToRefs(timeRangeStore)
const appStore = useAppStore()
const { chartGroup } = storeToRefs(useHoverSyncStore())

// Expose dispatchAction so parent components (e.g. TfoChartPanel) can control
// ECharts programmatically — required for right-panel legend ↔ chart sync.
const vchartRef = ref<InstanceType<typeof VChart> | null>(null)

defineExpose({
  dispatchAction: (action: Record<string, unknown>) => vchartRef.value?.dispatchAction(action as any),
})

// ── Drag-to-select-time (Grafana/Datadog "zoom") ─────────────────────────────
// Drag a rectangle across a TIME x-axis to set the GLOBAL absolute time window.
// Implemented with the ECharts `brush` component (lineX band) auto-activated via
// `takeGlobalCursor` so the plot is draggable WITHOUT clicking a toolbar button.
// On `brushEnd` we read the selected [startMs, endMs] (`coordRange` on a time
// axis is already in epoch-ms), push it to the time-range store's absolute mode,
// then clear the band and re-arm the cursor. The existing wheel/slider dataZoom
// (purely visual) is untouched — wheel = zoom view, drag = filter time range.
const isTimeAxis = computed(() => {
  const check = (a: unknown) => (a as Record<string, unknown> | null)?.type === 'time'
  const x = props.option?.xAxis
  return Array.isArray(x) ? x.some(check) : check(x)
})
// STANDARD on EVERY graph that has a time x-axis — no size/compact exception
// (mini/tiny/sparkline charts get it too when their axis is time). The only
// charts left out are those with no time dimension to select: non-time axes
// (category/pie/scatter/gauge) simply have no time window to map a drag onto.
const brushEnabled = computed(() => props.timeBrush && isTimeAxis.value)

function activateBrush() {
  if (!brushEnabled.value) return
  vchartRef.value?.dispatchAction({
    type: 'takeGlobalCursor',
    key: 'brush',
    brushOption: { brushType: 'lineX', brushMode: 'single' },
  } as any)
}

function clearAndRearm() {
  nextTick(() => {
    // Remove the drawn band so it doesn't linger over the (refetched) data.
    vchartRef.value?.dispatchAction({ type: 'brush', areas: [] } as any)
    activateBrush()
  })
}

function onBrushEnd(params: {
  areas?: Array<{ coordRange?: number[]; range?: number[] }>
}) {
  if (!brushEnabled.value) return
  const area = params?.areas?.[0]
  if (!area) return
  let a = Number(area.coordRange?.[0])
  let b = Number(area.coordRange?.[1])
  // Fallback: translate the pixel range → axis ms if coordRange is unavailable.
  if ((!isFinite(a) || !isFinite(b)) && Array.isArray(area.range) && area.range.length === 2) {
    const chart = vchartRef.value as unknown as {
      convertFromPixel?: (finder: Record<string, unknown>, value: number) => number
    } | null
    if (chart?.convertFromPixel) {
      a = Number(chart.convertFromPixel({ xAxisIndex: 0 }, area.range[0]))
      b = Number(chart.convertFromPixel({ xAxisIndex: 0 }, area.range[1]))
    }
  }
  if (!isFinite(a) || !isFinite(b)) {
    clearAndRearm()
    return
  }
  const start = Math.min(a, b)
  const end = Math.max(a, b)
  // Ignore accidental clicks / razor-thin selections (< 1s spans nothing useful).
  if (end - start < 1000) {
    clearAndRearm()
    return
  }
  timeRangeStore.setAbsolute(start, end)
  clearAndRearm()
}

// Arm the global brush cursor on mount and whenever the chart re-renders
// (setOption can reset the global cursor) so a drag always draws the band.
onMounted(() => {
  nextTick(() => activateBrush())
})
watch(brushEnabled, () => nextTick(() => activateBrush()))

const internalCollapsed = ref(false)
const isCollapsed = computed({
  get: () => props.queryCollapsed !== undefined ? props.queryCollapsed : internalCollapsed.value,
  set: (v: boolean) => { internalCollapsed.value = v },
})

/* Auto-generate query rows from chart series if not provided */
const autoQueries = computed<QueryRow[]>(() => {
  if (props.queries.length > 0) return props.queries
  if (!props.option?.series) return []
  const colors = (props.option.color as string[]) || SERIES_COLORS
  return (props.option.series as Array<{ name?: string; data?: unknown[] }>).map((s, i) => ({
    label: String.fromCharCode(65 + i),
    color: (colors[i % colors.length] as string) || '#3b82f6',
    query: s.name ? `FETCH metrics WHERE metric_name = '${s.name}'` : '',
    enabled: true,
    datasource: 'Metric',
    dialect: 'tfql' as const,
    legend: s.name || '',
    legendTemplate: '__name__',
  }))
})

const mergedOption = computed<EChartsOption>(() => {
  const isDark = resolvedTheme.value === 'dark'
  const textColor = isDark ? '#cbd5e1' : '#475569'

  // Alert overlay: vertical markLine at each alert's startsAt, injected into
  // the first series. Skipped when no alerts or no caller series.
  const alertMarkLine = props.alerts?.length ? buildAlertMarkLine(props.alerts) : null
  const injectAlerts = (series: EChartsOption['series']): EChartsOption['series'] => {
    if (!alertMarkLine || !series) return series
    const arr = Array.isArray(series) ? series : [series]
    if (arr.length === 0) return series
    const first = { ...arr[0] } as Record<string, unknown>
    first.markLine = alertMarkLine
    return [first as any, ...arr.slice(1)]
  }

  // Build the standard axis tooltip, optionally enriched so that when the user
  // hovers near an alert timestamp, the comprehensive alert context is appended.
  const stdTooltip = buildStdAxisTooltip(isDark, timezone.value, props.unit, props.maxTooltipItems)
  const enrichedTooltip = props.alerts?.length
    ? enrichTooltipWithAlerts(stdTooltip, props.alerts)
    : stdTooltip
  // Standard item tooltip for non-axis charts (pie/donut/scatter/heatmap) —
  // gives caller-less item-trigger charts the TFO tooltip standard (bold title
  // + dashed divider + key:value rows) instead of rendering with no tooltip.
  const stdItemTooltip = buildStdItemTooltip(props.unit, props.maxTooltipItems)

  return {
    textStyle: { fontFamily: 'Inter, sans-serif', color: textColor, fontSize: 11 },
    legend: {
      // Scrollable single-line legend — when many series exceed the chart
      // width, page through them with arrow buttons instead of word-wrapping
      // upward into the zoom slider. Always exactly one row tall.
      // Centered when items fit. With type:'scroll' the page arrows render
      // on the LEFT (pageButtonPosition:'start') so the scroll controls
      // never collide with the zoom-slider detail readout on the right.
      type: 'scroll',
      pageButtonPosition: 'start',
      bottom: 6, left: 'center',
      pageIconSize: 10,
      pageIconColor: isDark ? '#94a3b8' : '#64748b',
      pageIconInactiveColor: isDark ? '#334155' : '#cbd5e1',
      pageTextStyle: { color: textColor, fontSize: 10 },
      textStyle: { color: isDark ? '#ffffff' : '#111827', fontSize: 11, padding: [0, 0, 0, -2] },
      itemWidth: 13, itemHeight: 13, icon: 'circle', itemGap: 14,
    },
    // containLabel: true agar y-axis label tidak terpotong.
    // Stack from container bottom: legend (bottom 6) · slider (bottom 34, height
    // 18 → top ~52) · x-axis (grid bottom). bottom: 58 menaruh x-axis tepat di
    // atas slider (gap kecil ~6px) — sebelumnya 86 membuat jarak x-axis ke
    // slider/legend terlalu jauh.
    grid: { top: 30, right: 30, bottom: 58, left: 20, containLabel: true },
    dataZoom: [
      { type: 'inside', start: 0, end: 100 },
      {
        type: 'slider',
        start: 0,
        end: 100,
        height: 18,
        bottom: 34,
        show: true,
        showDetail: true,
        borderColor: 'transparent',
        backgroundColor: 'rgba(148, 163, 184, 0.08)',
        fillerColor: 'color-mix(in srgb, var(--primary, #0d9488) 15%, transparent)',
        handleStyle: { color: '#0d9488', borderColor: '#0d9488' },
        moveHandleStyle: { color: '#0d9488' },
        selectedDataBackground: { lineStyle: { color: '#0d9488' }, areaStyle: { color: 'color-mix(in srgb, var(--primary, #0d9488) 20%, transparent)' } },
        textStyle: { color: textColor, fontSize: 10 },
        dataBackground: { lineStyle: { color: 'rgba(148, 163, 184, 0.3)' }, areaStyle: { color: 'rgba(148, 163, 184, 0.1)' } },
        labelFormatter: (value: number, valueStr: string) => {
          const tz = timezone.value
          const ts = Number(value)
          if (!isNaN(ts) && ts > 1000000000) return fmtTz(ts, tz)
          if (valueStr) {
            const parsed = Date.parse(valueStr)
            if (!isNaN(parsed) && parsed > 1000000000) return fmtTz(parsed, tz)
            return valueStr
          }
          return String(value)
        },
      },
    ],
    series: [],
    color: [...SERIES_COLORS],
    ...props.option,
    // Standard axis-tooltip: full `yyyy-mm-dd hh:mm:ss` header + dashed axis
    // pointer + key:value rows. Applied AFTER `...props.option` so it can merge
    // the datetime formatter into a caller's axis tooltip that lacks one, while
    // leaving item-trigger / custom-formatter tooltips (scatter/heatmap) intact.
    // For caller-less pie/scatter/heatmap charts, the item-tooltip variant is
    // used so those charts get the same TFO tooltip standard.
    tooltip: resolveTooltip(
      props.option?.tooltip,
      enrichedTooltip,
      stdItemTooltip,
      props.option?.series,
    ) as EChartsOption['tooltip'],
    // Human-readable y-axis labels (only when the caller supplied a yAxis).
    ...(props.option?.yAxis
      ? { yAxis: withHumanYAxis(fillEmptyCategoryAxis(props.option.yAxis), props.unit) as EChartsOption['yAxis'] }
      : {}),
    // Pin time-axis min/max + tz formatter, and apply anti-overlap to every x-axis.
    // Empty category axes are filled with placeholder slots first so a zero
    // baseline always has somewhere to render (never a blank canvas).
    ...(props.option?.xAxis
      ? { xAxis: withTimeRangeXAxis(fillEmptyCategoryAxis(props.option.xAxis), new Date(appStore.globalTimeRange.start), new Date(appStore.globalTimeRange.end), timezone.value) as EChartsOption['xAxis'] }
      : {}),
    // Drag-to-select-time: the `brush` component (lineX band over the plot) that
    // backs the Grafana-style time-range select. The toolbox hosts the brush
    // feature (hidden — we activate it programmatically via takeGlobalCursor) so
    // no toolbar icon is shown. Only on full-size time-axis charts.
    ...(brushEnabled.value
      ? {
          toolbox: { show: false, feature: { brush: {} } },
          brush: {
            xAxisIndex: 0,
            brushType: 'lineX' as const,
            brushMode: 'single' as const,
            transformable: false,
            removeOnClick: true,
            throttleType: 'debounce' as const,
            throttleDelay: 200,
            brushStyle: {
              color: 'rgba(13, 148, 136, 0.12)',
              borderColor: 'rgba(13, 148, 136, 0.6)',
              borderWidth: 1,
            },
            z: 10,
          },
        }
      : {}),
    // Standard value-point markers + smooth lines (HOM reference) on every series,
    // plus alert markLine injection on the first series when alerts are provided,
    // plus the zero-baseline fallback so empty line/line-area/bar charts always
    // render a flat zero series instead of a blank "no data" canvas.
    ...(() => {
      // Fill null/missing buckets in populated line/bar series with 0 first so a
      // gappy trend shows a point at every slot (wholly-empty series are left for
      // the zero-baseline step below — never fabricated into a flat 0 curve).
      const gapFilled = fillSeriesGaps(props.option?.series ?? [])
      const displayed = applyDisplayType(gapFilled, props.chartType)
      const standardized = withStandardSeries(displayed, !props.compact)
      const arr = Array.isArray(standardized) ? [...standardized] : [standardized]
      // Inject the flat zero baseline ONLY for empty line/bar (cartesian) charts —
      // added AFTER withStandardSeries so its quiet no-marker styling is preserved
      // (the standard pass would otherwise force value points onto the flat line).
      if (
        needsZeroBaseline(
          props.option?.series,
          hasUsableAxis(props.option?.xAxis) || hasUsableAxis(props.option?.yAxis),
          props.chartType,
        )
      ) {
        arr.push(
          buildZeroBaseline(props.option?.xAxis, props.option?.yAxis, props.chartType, appStore.globalTimeRange),
        )
      }
      // Preserve prior behavior: only emit a `series` key when the caller had one
      // OR we injected a baseline (never fabricate series onto pie/gauge/etc).
      if (props.option?.series === undefined && arr.length === 0) return {}
      return { series: injectAlerts(arr as EChartsOption['series']) as EChartsOption['series'] }
    })(),
  }
})

// Re-arm the brush cursor after each option update (setOption resets the global
// cursor), so a drag keeps drawing the selection band on every re-render.
watch(mergedOption, () => {
  if (brushEnabled.value) nextTick(() => activateBrush())
})

/**
 * Wrap a standard axis-tooltip formatter so that when the hovered timestamp is
 * within ~60s of an alert's startsAt, the comprehensive alert context HTML is
 * appended beneath the normal series rows.
 */
function enrichTooltipWithAlerts(
  std: Record<string, unknown>,
  alerts: Alert[],
): Record<string, unknown> {
  const baseFormatter = std.formatter as ((params: unknown) => string) | undefined
  return {
    ...std,
    formatter: (params: unknown) => {
      const base = baseFormatter ? baseFormatter(params) : ''
      const arr = Array.isArray(params) ? params : [params]
      const first = arr[0] as { axisValue?: string } | undefined
      const hoveredTs = Number(first?.axisValue)
      if (!isNaN(hoveredTs) && hoveredTs > 1000000000) {
        // Find the nearest alert within a 60-second window.
        const nearest = alerts
          .map((a) => ({ alert: a, delta: Math.abs(a.startsAt - hoveredTs) }))
          .filter((x) => x.delta <= 60_000)
          .sort((a, b) => a.delta - b.delta)[0]
        if (nearest) {
          return `${base}<div style="border-top:1px solid rgba(148,163,184,0.3);margin-top:6px;padding-top:6px">${buildAlertTooltipHtml(nearest.alert)}</div>`
        }
      }
      return base
    },
  }
}

/* Height: fixed value, independent per chart. minHeight is capped at the
 * requested height so compact charts (donuts, sparklines, gauges) are NOT
 * stretched to the 300px timeseries floor — otherwise a pie's canvas grows past
 * its container and any center-overlay drifts off the donut hole. */
const heightStyle = computed(() => {
  const raw = typeof props.height === 'number' ? `${props.height}px` : props.height
  const minH = typeof props.height === 'number' ? `${Math.min(props.height, 300)}px` : '300px'
  return { height: raw, minHeight: minH }
})
</script>

<template>
  <div class="tfo-chart-wrapper">
    <!-- Chart canvas + badge inside (position relative) -->
    <div
      class="tfo-chart"
      :style="heightStyle"
    >
      <VChart
        ref="vchartRef"
        :option="mergedOption"
        :autoresize="autoresize"
        :loading="loading"
        :group="chartGroup"
        @brushEnd="onBrushEnd"
      />
      <!-- Badge INSIDE chart — z-index above ECharts -->
      <div
        v-if="showTimeBadge"
        class="zoom-timeframe-badge"
      >
        <TfoIcon
          icon="time"
          :size="11"
        />
        <span>{{ range }}</span>
      </div>
    </div>

    <!-- toggle-bar + sq-bar -->
    <TfoQueryEditor
      v-if="showQueryBar && autoQueries.length > 0"
      :rows="autoQueries"
      :widget-id="widgetId"
      :signal="signal"
      :widget-type="widgetType"
      :unit="unit"
      :description="description"
      :extra-badges="extraBadges"
      :collapsed="isCollapsed"
      :widget-props-collapsed="widgetPropsCollapsed"
      @update:collapsed="isCollapsed = $event"
    />
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-chart.scss"></style>
