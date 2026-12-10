/**
 * useLiveData — mock streaming layer for the demo dashboard.
 *
 * The platform v1.0 mock data was imported once at module load and never
 * changed, so the UI felt "dead" — you had to refresh to see anything move.
 * These composables replace that pattern with a small set of reactive streams
 * driven by per-composable tickers (@vueuse/core useIntervalFn). Tickers
 * pause automatically when the document is hidden (background tab) and clean
 * up on scope dispose.
 *
 * Three primitives cover the common dashboard cases:
 *   - useLiveSeries   → sliding time-window for sparklines / charts
 *   - useLiveCounter  → drifting scalar for stat cards
 *   - useLiveFeed     → growing list for log/alert/event streams
 *
 * All randomness is mean-reverting; values stay close to the supplied base so
 * the demo never drifts into absurd territory over long sessions.
 */

import { ref, watch, type Ref } from 'vue'
import { useIntervalFn, useDocumentVisibility } from '@vueuse/core'

// -----------------------------------------------------------------------------
// Internal helpers
// -----------------------------------------------------------------------------

export interface SeriesPoint {
  timestamp: number
  value: number
}

export interface SeriesOptions {
  /** Number of points to keep in the window. Default 60. */
  points?: number
  /** Center value the series drifts around. Default 100. */
  base?: number
  /** How far each tick can deviate from the base. Default 10. */
  variance?: number
  /** Optional slow drift direction. */
  trend?: 'up' | 'down' | 'flat'
  /** Inject occasional spikes (probability per tick ≈ 5%). */
  spike?: boolean
  /** Tick interval in ms. Default 3000. */
  intervalMs?: number
  /** Pause ticking when the tab is hidden. Default true. */
  pauseWhenHidden?: boolean
}

function seedSeries(opts: {
  points: number
  base: number
  variance: number
  trend: 'up' | 'down' | 'flat'
  spike: boolean
}): SeriesPoint[] {
  const { points, base, variance, trend, spike } = opts
  const now = Date.now()
  return Array.from({ length: points }, (_, i) => {
    const ts = now - (points - i) * 60_000
    const noise = (Math.sin(i * 0.3) + Math.random() - 0.5) * variance
    const drift = trend === 'up' ? i * 0.4 : trend === 'down' ? -i * 0.4 : 0
    const spikeBoost = spike && i === Math.floor(points * 0.75) ? variance * 4 : 0
    return { timestamp: ts, value: Math.max(0, base + noise + drift + spikeBoost) }
  })
}

function nextPoint(
  prev: number,
  opts: { base: number; variance: number; trend: 'up' | 'down' | 'flat'; spike: boolean },
): number {
  const { base, variance, trend, spike } = opts
  // Mean-reverting random walk: pull slightly toward base so we don't wander away.
  const revert = (base - prev) * 0.08
  const noise = (Math.random() - 0.5) * variance
  const drift = trend === 'up' ? 0.4 : trend === 'down' ? -0.4 : 0
  const spikeBoost = spike && Math.random() < 0.05 ? variance * 4 : 0
  return Math.max(0, prev + revert + noise + drift + spikeBoost)
}

/**
 * Bind a useIntervalFn's pause/resume to document visibility.
 * Returns the interval controller (already running).
 */
function bindVisibility(
  interval: ReturnType<typeof useIntervalFn>,
  pauseWhenHidden: boolean,
): void {
  if (!pauseWhenHidden) return
  const visibility = useDocumentVisibility()
  watch(
    visibility,
    (v) => {
      if (v === 'hidden') interval.pause()
      else interval.resume()
    },
    { immediate: true },
  )
}

// -----------------------------------------------------------------------------
// Public composables
// -----------------------------------------------------------------------------

/**
 * Sliding time-series. Returns a ref holding the last `points` samples;
 * every `intervalMs` a new point is appended and the oldest is dropped.
 */
export function useLiveSeries(opts: SeriesOptions = {}): Ref<SeriesPoint[]> {
  const {
    points = 60,
    base = 100,
    variance = 10,
    trend = 'flat',
    spike = false,
    intervalMs = 3000,
    pauseWhenHidden = true,
  } = opts

  const series = ref<SeriesPoint[]>(seedSeries({ points, base, variance, trend, spike }))

  const interval = useIntervalFn(
    () => {
      const current = series.value
      const last = current[current.length - 1]
      // Seed guarantees ≥1 point, but noUncheckedIndexedAccess types this as
      // possibly-undefined — fall back to base if the array were ever empty.
      const prev = last ? last.value : base
      const value = nextPoint(prev, { base, variance, trend, spike })
      const next = current.slice(1)
      next.push({ timestamp: Date.now(), value })
      series.value = next
    },
    intervalMs,
    { immediate: true, immediateCallback: false },
  )
  bindVisibility(interval, pauseWhenHidden)

  return series
}

/**
 * Drifting scalar. Returns a ref<number> that wanders around `base` and
 * slowly reverts to it. Use for stat-card counters that should "tick".
 */
export function useLiveCounter(opts: {
  base: number
  variance?: number
  intervalMs?: number
  pauseWhenHidden?: boolean
}): Ref<number> {
  const {
    base,
    variance = Math.max(1, Math.abs(base) * 0.02),
    intervalMs = 2500,
    pauseWhenHidden = true,
  } = opts
  const value = ref(base)

  const interval = useIntervalFn(
    () => {
      const revert = (base - value.value) * 0.1
      const noise = (Math.random() - 0.5) * variance
      value.value = Math.max(0, value.value + revert + noise)
    },
    intervalMs,
    { immediate: true, immediateCallback: false },
  )
  bindVisibility(interval, pauseWhenHidden)

  return value
}

/**
 * Growing feed of items. Every tick a new item built by `factory` is
 * prepended; the list is capped at `max` entries (default 200).
 */
export function useLiveFeed<T>(opts: {
  initial: T[]
  factory: (tickIndex: number) => T
  intervalMs?: number
  max?: number
  pauseWhenHidden?: boolean
}): Ref<T[]> {
  const { initial, factory, intervalMs = 5000, max = 200, pauseWhenHidden = true } = opts
  const items = ref<T[]>([...initial]) as Ref<T[]>
  let tickIndex = 0

  const interval = useIntervalFn(
    () => {
      tickIndex += 1
      const next = [factory(tickIndex), ...items.value]
      items.value = next.length > max ? next.slice(0, max) : next
    },
    intervalMs,
    { immediate: true, immediateCallback: false },
  )
  bindVisibility(interval, pauseWhenHidden)

  return items
}
