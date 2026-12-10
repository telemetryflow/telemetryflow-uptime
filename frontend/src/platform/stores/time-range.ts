// =============================================================================
// Time Range Store — global time picker state per NEW-MENUS.md §TOP BAR.3
// =============================================================================

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export type QuickRange =
  | '5m'
  | '15m'
  | '30m'
  | '1h'
  | '3h'
  | '6h'
  | '12h'
  | '24h'
  | '2d'
  | '7d'
  | '14d'
  | '30d'
  | '90d'

export type RefreshInterval = 'off' | '5s' | '10s' | '30s' | '1m' | '5m' | '15m'

interface RangePreset {
  id: QuickRange
  label: string
  ms: number
  /** Group label — consecutive items with the same group render together;
   *  a dotted divider is shown between groups per NEW-MENUS.md spec. */
  group: 'minutes' | 'hours' | 'day' | 'days' | 'weeks'
}

export const QUICK_RANGES: RangePreset[] = [
  // ── Minutes ──
  { id: '5m', label: 'Last 5 minutes', ms: 5 * 60 * 1000, group: 'minutes' },
  { id: '15m', label: 'Last 15 minutes', ms: 15 * 60 * 1000, group: 'minutes' },
  { id: '30m', label: 'Last 30 minutes', ms: 30 * 60 * 1000, group: 'minutes' },
  // ── Hours ──
  { id: '1h', label: 'Last 1 hour', ms: 60 * 60 * 1000, group: 'hours' },
  { id: '3h', label: 'Last 3 hours', ms: 3 * 60 * 60 * 1000, group: 'hours' },
  { id: '6h', label: 'Last 6 hours', ms: 6 * 60 * 60 * 1000, group: 'hours' },
  { id: '12h', label: 'Last 12 hours', ms: 12 * 60 * 60 * 1000, group: 'hours' },
  // ── 24 hours (own group) ──
  { id: '24h', label: 'Last 24 hours', ms: 24 * 60 * 60 * 1000, group: 'day' },
  // ── Days ──
  { id: '2d', label: 'Last 2 days', ms: 2 * 24 * 60 * 60 * 1000, group: 'days' },
  { id: '7d', label: 'Last 7 days', ms: 7 * 24 * 60 * 60 * 1000, group: 'days' },
  // ── Weeks (14d +) ──
  { id: '14d', label: 'Last 14 days', ms: 14 * 24 * 60 * 60 * 1000, group: 'weeks' },
  { id: '30d', label: 'Last 30 days', ms: 30 * 24 * 60 * 60 * 1000, group: 'weeks' },
  { id: '90d', label: 'Last 90 days', ms: 90 * 24 * 60 * 60 * 1000, group: 'weeks' },
]

export const REFRESH_INTERVALS: { id: RefreshInterval; label: string; ms: number }[] = [
  { id: 'off', label: 'Off', ms: 0 },
  { id: '5s', label: '5s', ms: 5_000 },
  { id: '10s', label: '10s', ms: 10_000 },
  { id: '30s', label: '30s', ms: 30_000 },
  { id: '1m', label: '1m', ms: 60_000 },
  { id: '5m', label: '5m', ms: 5 * 60_000 },
  { id: '15m', label: '15m', ms: 15 * 60_000 },
]

export interface TzEntry {
  id: string
  label: string
  location: string
  offset: string
  isDefault?: boolean
  region?: string
}

export const COMMON_TIMEZONES: TzEntry[] = [
  { id: 'UTC', label: 'UTC', location: 'Coordinated Universal Time', offset: '+00:00' },
  { id: 'browser', label: 'Browser Time', location: 'Local browser time', offset: '' },
  {
    id: 'Asia/Jakarta',
    label: 'Asia/Jakarta',
    location: 'Indonesia, WIB',
    offset: '+07:00',
    isDefault: true,
    region: 'Asia',
  },
  {
    id: 'Asia/Singapore',
    label: 'Asia/Singapore',
    location: 'Singapore, SGT',
    offset: '+08:00',
    region: 'Asia',
  },
  {
    id: 'Asia/Tokyo',
    label: 'Asia/Tokyo',
    location: 'Japan, JST',
    offset: '+09:00',
    region: 'Asia',
  },
  {
    id: 'Asia/Shanghai',
    label: 'Asia/Shanghai',
    location: 'China, CST',
    offset: '+08:00',
    region: 'Asia',
  },
  {
    id: 'Europe/London',
    label: 'Europe/London',
    location: 'United Kingdom, GMT',
    offset: '+00:00',
    region: 'Europe',
  },
  {
    id: 'Europe/Paris',
    label: 'Europe/Paris',
    location: 'France, CET',
    offset: '+01:00',
    region: 'Europe',
  },
  {
    id: 'America/New_York',
    label: 'America/New_York',
    location: 'USA, EST',
    offset: '-05:00',
    region: 'America',
  },
  {
    id: 'America/Chicago',
    label: 'America/Chicago',
    location: 'USA, CST',
    offset: '-06:00',
    region: 'America',
  },
  {
    id: 'America/Los_Angeles',
    label: 'America/Los_Angeles',
    location: 'USA, PST',
    offset: '-08:00',
    region: 'America',
  },
  {
    id: 'Australia/Sydney',
    label: 'Australia/Sydney',
    location: 'Australia, AEDT',
    offset: '+11:00',
    region: 'Australia',
  },
]

export const useTimeRangeStore = defineStore(
  'tfo-time-range',
  () => {
    const range = ref<QuickRange>('15m') // global default: Last 15 minutes
    const refresh = ref<RefreshInterval>('5m') // global default: auto-refresh 5 minutes
    const timezone = ref('Asia/Jakarta')

    // Mode: 'relative' = a rolling "now - X" preset; 'absolute' = a fixed
    // from/to window (epoch ms) chosen from the calendar or explicit dates.
    const mode = ref<'relative' | 'absolute'>('relative')
    const absFrom = ref<number>(Date.now() - 15 * 60 * 1000)
    const absTo = ref<number>(Date.now())

    const now = ref(Date.now())
    let timer: ReturnType<typeof setInterval> | null = null

    const rangeMs = computed(
      () => QUICK_RANGES.find((r) => r.id === range.value)?.ms ?? 15 * 60 * 1000,
    )

    // fromTime/toTime are the single source of truth consumed by the
    // DefaultLayout bridge (→ appStore.globalTimeRange → every data query).
    // Branch on mode so an absolute window flows through unchanged.
    const fromTime = computed(() =>
      mode.value === 'absolute' ? new Date(absFrom.value) : new Date(now.value - rangeMs.value),
    )
    const toTime = computed(() =>
      mode.value === 'absolute' ? new Date(absTo.value) : new Date(now.value),
    )

    function setRange(r: QuickRange) {
      range.value = r
      mode.value = 'relative'
    }

    /** Set a fixed absolute window (epoch ms). Switches to absolute mode. */
    function setAbsolute(fromMs: number, toMs: number) {
      // Guard against inverted ranges — swap so from <= to.
      const f = Math.min(fromMs, toMs)
      const t = Math.max(fromMs, toMs)
      absFrom.value = f
      absTo.value = t
      mode.value = 'absolute'
    }

    function setRefresh(r: RefreshInterval) {
      refresh.value = r
      if (timer) clearInterval(timer)
      const interval = REFRESH_INTERVALS.find((i) => i.id === r)?.ms ?? 0
      if (interval > 0) {
        timer = setInterval(() => {
          now.value = Date.now()
        }, interval)
      }
    }

    function setTimezone(tz: string) {
      timezone.value = tz
    }

    function refreshNow() {
      now.value = Date.now()
    }

    return {
      range,
      refresh,
      timezone,
      mode,
      absFrom,
      absTo,
      now,
      rangeMs,
      fromTime,
      toTime,
      setRange,
      setAbsolute,
      setRefresh,
      setTimezone,
      refreshNow,
    }
  },
  {
    persist: {
      key: 'tfo-time-range',
      storage: typeof window !== 'undefined' ? localStorage : undefined,
      pick: ['range', 'refresh', 'timezone', 'mode', 'absFrom', 'absTo'],
    },
  } as any,
)
