<script setup lang="ts">
// TfoTopbar — top navigation bar per NEW-MENUS.md §TOP BAR.
// Slots: burger toggle, page title, command palette trigger, time range,
// refresh interval, refresh button, connection indicator, theme switch, avatar.
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useLayoutStore } from '@/platform/stores/layout'
import { useAuthStore as usePlatformAuthStore } from '@/platform/stores/auth'
import { useAuthStore } from '@/store/auth'
import {
  useTimeRangeStore,
  QUICK_RANGES,
  REFRESH_INTERVALS,
  COMMON_TIMEZONES,
  type QuickRange,
} from '@/platform/stores/time-range'
import { useNavigation } from '@/platform/navigation/useNavigation'
import { useBreakpoint } from '@/platform/composables/useBreakpoint'
import { useI18n } from 'vue-i18n'
import { LOCALE_META, SORTED_LOCALES, applyLocale, type AppLocale } from '@/platform/i18n'

const router = useRouter()
const layoutStore = useLayoutStore()
// Platform stub store used only for logout side-effect (session cleanup)
const platformAuthStore = usePlatformAuthStore()
// Real auth store — drives user display: name, email, roles
const authStore = useAuthStore()
const timeStore = useTimeRangeStore()
const { state: layoutState, resolvedTheme } = storeToRefs(layoutStore)
const { activeLabel, activeProductLabel, activeIcon } = useNavigation()
const { isMobile } = useBreakpoint()

const timeMenuOpen = ref(false)
const refreshMenuOpen = ref(false)
const userMenuOpen = ref(false)
const isRefreshing = ref(false)
const langMenuOpen = ref(false)

// ─── i18n ───────────────────────────────────────────────────────────────────
const { locale } = useI18n()
const currentLocale = computed(() => locale.value as AppLocale)
const localeOptions = computed(() =>
  SORTED_LOCALES.map((id) => ({
    id,
    label: LOCALE_META[id].label,
    short: LOCALE_META[id].short,
    active: id === currentLocale.value,
  })),
)

function selectLocale(id: AppLocale) {
  applyLocale(id)
  langMenuOpen.value = false
}

// ─── Absolute range form (per spec §TOP BAR.3 Kolom-1) ────────────────────────
const fromExpr = ref('now-15m')
const toExpr = ref('now')
const tzSearch = ref('')
const tzPanelOpen = ref(false)
const copyState = ref<'idle' | 'copied'>('idle')

const activeQuickRange = computed(() => QUICK_RANGES.find((r) => r.id === timeStore.range) ?? null)

// Pill label: show the formatted absolute window in absolute mode, else the preset.
function fmtAbs(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
const rangeLabel = computed(() => {
  if (timeStore.mode === 'absolute') {
    return `${fmtAbs(timeStore.fromTime)} → ${fmtAbs(timeStore.toTime)}`
  }
  return activeQuickRange.value?.label ?? 'Custom range'
})

// Calendar (datetime range) — a [from,to] pair of "yyyy-MM-dd HH:mm:ss" strings.
const CAL_FMT = 'yyyy-MM-dd HH:mm:ss'
const calendarRange = ref<[string, string] | null>(null)

function onCalendarChange(v: string | [string, string] | null) {
  if (Array.isArray(v) && v[0] && v[1]) {
    calendarRange.value = [v[0], v[1]]
    // Reflect into the From/To expression fields so they stay in sync.
    fromExpr.value = v[0]
    toExpr.value = v[1]
  } else {
    calendarRange.value = null
  }
}

const activeTz = computed(() => COMMON_TIMEZONES.find((t) => t.id === timeStore.timezone) ?? null)

const filteredTz = computed(() => {
  const q = tzSearch.value.trim().toLowerCase()
  if (!q) return COMMON_TIMEZONES
  return COMMON_TIMEZONES.filter((t) => {
    return (
      t.label.toLowerCase().includes(q) ||
      t.location.toLowerCase().includes(q) ||
      t.id.toLowerCase().includes(q) ||
      t.offset.toLowerCase().includes(q)
    )
  })
})

function onBurger() {
  if (isMobile.value) {
    layoutStore.toggleMobileSidebar()
  } else {
    layoutStore.toggleSidebar()
  }
}

function onRefresh() {
  timeStore.refreshNow()
  // Brief spin animation feedback so the user sees the refresh fire
  isRefreshing.value = true
  setTimeout(() => {
    isRefreshing.value = false
  }, 600)
}

function toggleTimeMenu() {
  timeMenuOpen.value = !timeMenuOpen.value
  if (timeMenuOpen.value) {
    // Sync the From/To fields + calendar with the current window so Apply is sensible.
    if (timeStore.mode === 'absolute') {
      const f = fmtAbs(timeStore.fromTime) + ':00'
      const t = fmtAbs(timeStore.toTime) + ':00'
      fromExpr.value = f
      toExpr.value = t
      calendarRange.value = [f, t]
    } else {
      fromExpr.value = activeQuickRange.value ? `now-${activeQuickRange.value.id}` : 'now-15m'
      toExpr.value = 'now'
      calendarRange.value = null
    }
  }
}

function closeAllMenus() {
  timeMenuOpen.value = false
  refreshMenuOpen.value = false
  userMenuOpen.value = false
  tzPanelOpen.value = false
}

function selectRange(id: QuickRange) {
  timeStore.setRange(id)
  fromExpr.value = `now-${id}`
  toExpr.value = 'now'
  timeMenuOpen.value = false
}

// Parse `now-Xm`/`now-Xh`/`now-Xd` and `now` into milliseconds-from-now.
function parseDurationToMs(expr: string): number | null {
  const trimmed = expr.trim().toLowerCase()
  if (trimmed === 'now') return 0
  const m = trimmed.match(/^now-(\d+)(ms|s|m|h|d|w)$/)
  if (!m) return null
  const n = Number(m[1])
  switch (m[2]) {
    case 'ms':
      return n
    case 's':
      return n * 1000
    case 'm':
      return n * 60 * 1000
    case 'h':
      return n * 60 * 60 * 1000
    case 'd':
      return n * 24 * 60 * 60 * 1000
    case 'w':
      return n * 7 * 24 * 60 * 60 * 1000
    default:
      return null
  }
}

// Resolve a From/To expression to an absolute epoch-ms instant. Accepts:
//   - "now"            → current instant
//   - "now-15m/1h/2d"  → now minus a duration
//   - an absolute date → "yyyy-MM-dd HH:mm[:ss]" / ISO-8601 / anything Date parses
function parseExprToMs(expr: string): number | null {
  const t = expr.trim()
  if (!t) return null
  if (t.toLowerCase() === 'now') return Date.now()
  const rel = parseDurationToMs(t) // ms-ago for "now-X"
  if (rel !== null) return Date.now() - rel
  // Absolute: normalize "yyyy-MM-dd HH:mm:ss" to ISO for reliable parsing.
  const iso = t.includes('T') ? t : t.replace(' ', 'T')
  const d = new Date(iso)
  if (!isNaN(d.getTime())) return d.getTime()
  const d2 = new Date(t)
  return isNaN(d2.getTime()) ? null : d2.getTime()
}

function applyAbsolute() {
  // Clean rolling preset ("now-X" / "now" matching a QuickRange) → relative mode.
  if (toExpr.value.trim().toLowerCase() === 'now') {
    const ms = parseDurationToMs(fromExpr.value)
    if (ms !== null) {
      const match = QUICK_RANGES.find((r) => r.ms === ms)
      if (match) {
        timeStore.setRange(match.id)
        timeMenuOpen.value = false
        return
      }
    }
  }
  // Otherwise a fixed absolute window (calendar or explicit dates / custom "now-X").
  const fromMs = parseExprToMs(fromExpr.value)
  const toMs = parseExprToMs(toExpr.value)
  if (fromMs === null || toMs === null) return
  timeStore.setAbsolute(fromMs, toMs)
  timeMenuOpen.value = false
}

async function copyAbsolute() {
  const payload = `from=${fromExpr.value}&to=${toExpr.value}`
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(payload)
    }
    copyState.value = 'copied'
    setTimeout(() => {
      copyState.value = 'idle'
    }, 1500)
  } catch {
    // Clipboard may be unavailable (sandbox); fail silently.
  }
}

function toggleTzPanel() {
  tzPanelOpen.value = !tzPanelOpen.value
  if (tzPanelOpen.value) tzSearch.value = ''
}

function selectTimezone(id: string) {
  timeStore.setTimezone(id)
  tzPanelOpen.value = false
  tzSearch.value = ''
}

function selectRefresh(id: (typeof REFRESH_INTERVALS)[number]['id']) {
  timeStore.setRefresh(id)
  refreshMenuOpen.value = false
}

function toggleTheme() {
  layoutStore.toggleTheme()
}

async function logout() {
  await platformAuthStore.logout()
  await authStore.logout()
  router.push({ name: 'Login' })
}

function gotoAccount(path = '/account') {
  userMenuOpen.value = false
  router.push(path)
}

// ─── User menu avatar — driven by the real auth store ────────────────────────
const userDisplayName = computed(() => authStore.displayName ?? authStore.currentUser?.email ?? '')
const userEmail = computed(() => authStore.currentUser?.email ?? '')

const userInitials = computed(() => {
  const name = userDisplayName.value
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  if (parts[0]?.length) return parts[0].slice(0, 2).toUpperCase()
  return 'GU'
})

// userRoles from the real store is string[] like ['super_administrator']
const userPrimaryRole = computed(() => authStore.userRoles[0] ?? 'demo')

const userAvatarGradient = computed(() => {
  const gradients: Record<string, string> = {
    super_administrator: 'linear-gradient(135deg, #f59e0b, #d97706)',
    administrator: 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
    developer: 'linear-gradient(135deg, #3b82f6, #2563eb)',
    viewer: 'linear-gradient(135deg, #10b981, #059669)',
    demo: 'linear-gradient(135deg, #6b7280, #4b5563)',
  }
  return gradients[userPrimaryRole.value] ?? gradients.demo
})
</script>

<template>
  <header class="topbar">
    <!-- Left: burger + breadcrumb/title -->
    <div class="topbar__left">
      <button
        class="icon-btn topbar__burger"
        :class="{ 'is-active': !layoutState.sidebarCollapsed }"
        aria-label="Toggle sidebar"
        @click="onBurger"
      >
        <TfoIcon icon="carbon:menu" :size="18" />
      </button>
      <!-- Topbar mirrors the SIDE MENU entry: same icon (activeIcon) + label
           (activeLabel) as the active nav node, independent of the page's own
           TfoPageHeader. Falls back to the published page title / product label
           for routes with no nav match. Keeping icon+label from one source
           (useNavigation) keeps the topbar uniform with the sidebar. -->
      <span class="topbar__heading">
        <TfoIcon v-if="activeIcon" :icon="activeIcon" :size="16" class="topbar__title-icon" />
        <span class="topbar__title">{{ activeLabel || layoutStore.pageTitle || activeProductLabel || 'TelemetryFlow' }}</span>
      </span>
    </div>

    <!-- Actions -->
    <div class="topbar__actions">
      <!-- Command palette trigger -->
      <button class="cmd-trigger" @click="layoutStore.toggleCommandPalette(true)">
        <TfoIcon icon="carbon:search" :size="14" />
        <span class="label">Search…</span>
        <span class="kbd">⌘K</span>
      </button>

      <!-- ─── Global Time Range Dropdown — Grafana 2-column design ─── -->
      <div class="topbar__menu-host">
        <button class="time-pill" @click="toggleTimeMenu">
          <TfoIcon icon="carbon:time" :size="14" />
          <span>{{ rangeLabel }}</span>
          <TfoIcon icon="carbon:chevron-down" :size="12" />
        </button>

        <div v-if="timeMenuOpen" class="tfo-menu tfo-time-menu" @click.stop>
          <!-- 2-column grid: absolute (left) + quick ranges (right) -->
          <div class="tfo-time-menu__cols">
            <!-- ── Kolom-1: Absolute time range ── -->
            <div class="tfo-time-menu__absolute">
              <div class="tfo-menu__label">Absolute time range</div>
              <label class="tfo-trp__row">
                <span>From</span>
                <input
                  v-model="fromExpr"
                  type="text"
                  class="tfo-input"
                  placeholder="now-15m"
                  autocomplete="off"
                />
              </label>
              <label class="tfo-trp__row">
                <span>To</span>
                <input
                  v-model="toExpr"
                  type="text"
                  class="tfo-input"
                  placeholder="now"
                  autocomplete="off"
                />
              </label>

              <!-- Calendar date-range picker — pick an absolute window visually. -->
              <div class="tfo-trp__calendar">
                <span class="tfo-trp__calendar-label">
                  <TfoIcon icon="carbon:calendar" :size="13" />
                  Pick from calendar
                </span>
                <TfoDatePicker
                  type="datetimerange"
                  :value="calendarRange"
                  :value-format="CAL_FMT"
                  placeholder="Select start & end"
                  :actions="['clear', 'confirm']"
                  @update:value="onCalendarChange"
                />
              </div>

              <div class="tfo-trp__actions">
                <button class="tfo-btn is-ghost is-sm" type="button" @click="copyAbsolute">
                  <TfoIcon
                    :icon="copyState === 'copied' ? 'carbon:checkmark' : 'carbon:copy'"
                    :size="14"
                  />
                  <span>{{ copyState === 'copied' ? 'Copied' : 'Copy' }}</span>
                </button>
                <button class="tfo-btn is-primary is-sm" type="button" @click="applyAbsolute">
                  Apply
                </button>
              </div>
            </div>

            <!-- ── Kolom-2: Quick ranges with dotted group dividers ── -->
            <div class="tfo-time-menu__quick">
              <div class="tfo-menu__label">Quick ranges</div>
              <div class="tfo-time-menu__quicklist">
                <template v-for="(r, i) in QUICK_RANGES" :key="r.id">
                  <!-- Dotted divider between groups (per NEW-MENUS.md spec) -->
                  <div
                    v-if="i > 0 && QUICK_RANGES[i - 1]?.group !== r.group"
                    class="tfo-time-menu__quick-divider"
                  />
                  <button
                    class="tfo-menu__item tfo-time-menu__quick-item"
                    :class="{ 'is-active': timeStore.mode === 'relative' && timeStore.range === r.id }"
                    @click="selectRange(r.id)"
                  >
                    {{ r.label }}
                  </button>
                </template>
              </div>
            </div>
          </div>

          <!-- ── Below columns: Timezone selector ── -->
          <div class="tfo-time-menu__divider" />
          <div class="tfo-time-menu__tz">
            <div class="tfo-time-menu__tz-head">
              <TfoIcon icon="carbon:earth" :size="14" />
              <div class="tfo-time-menu__tz-info">
                <span class="tfo-time-menu__tz-name">{{
                  activeTz?.label ?? timeStore.timezone
                }}</span>
                <span class="tfo-time-menu__tz-loc text-muted">{{ activeTz?.location ?? '' }}</span>
              </div>
              <span v-if="activeTz?.offset" class="tfo-time-menu__tz-offset mono">
                UTC{{ activeTz.offset }}
              </span>
              <button class="tfo-btn is-ghost is-xs" type="button" @click="toggleTzPanel">
                <TfoIcon
                  :icon="tzPanelOpen ? 'carbon:chevron-up' : 'carbon:chevron-down'"
                  :size="12"
                />
                <span>Change Setting</span>
              </button>
            </div>

            <div v-if="tzPanelOpen" class="tfo-time-menu__tz-panel">
              <div class="tfo-trp__row">
                <input
                  v-model="tzSearch"
                  type="text"
                  class="tfo-input"
                  placeholder="Type to search (country, city, abbreviation)"
                  autocomplete="off"
                />
              </div>
              <div class="tfo-time-menu__tz-list">
                <button
                  v-for="tz in filteredTz"
                  :key="tz.id"
                  class="tfo-menu__item tfo-time-menu__tz-item"
                  :class="{ 'is-active': timeStore.timezone === tz.id }"
                  @click="selectTimezone(tz.id)"
                >
                  <div class="tfo-time-menu__tz-item-info">
                    <span class="tfo-time-menu__tz-item-name">{{ tz.label }}</span>
                    <span class="tfo-time-menu__tz-item-loc text-muted">{{ tz.location }}</span>
                  </div>
                  <span v-if="tz.offset" class="tfo-time-menu__tz-item-offset mono">
                    UTC{{ tz.offset }}
                  </span>
                </button>
                <div v-if="filteredTz.length === 0" class="tfo-time-menu__tz-empty text-muted">
                  No matching timezones found
                </div>
              </div>
            </div>
          </div>

          <div class="tfo-time-menu__footer">
            <button class="tfo-btn is-ghost is-sm" type="button" @click="closeAllMenus">
              Cancel
            </button>
          </div>
        </div>
      </div>

      <!-- ─── Auto-refresh selector ───
           Per v1 TopBar.vue reference: a compact `n-select`-style button
           that shows the current interval (Off / 5s / 10s / 30s / 1m / 5m / 15m)
           + chevron. Same height as the time-pill but secondary styling so
           the pair reads as (primary=time-range) + (secondary=auto-refresh). -->
      <div class="topbar__menu-host">
        <button
          class="auto-refresh-btn"
          :class="{ 'is-active': timeStore.refresh !== 'off' }"
          aria-label="Auto-refresh interval"
          @click="refreshMenuOpen = !refreshMenuOpen"
        >
          <TfoIcon icon="carbon:renew" :size="14" />
          <span class="auto-refresh-btn__label">{{ timeStore.refresh }}</span>
          <TfoIcon icon="carbon:chevron-down" :size="12" />
        </button>
        <div v-if="refreshMenuOpen" class="tfo-menu tfo-menu--narrow" @click.stop>
          <div class="tfo-menu__label">Auto refresh</div>
          <button
            v-for="r in REFRESH_INTERVALS"
            :key="r.id"
            class="tfo-menu__item"
            :class="{ 'is-active': timeStore.refresh === r.id }"
            @click="selectRefresh(r.id)"
          >
            <TfoIcon
              :icon="timeStore.refresh === r.id ? 'carbon:checkmark' : 'carbon:time'"
              :size="14"
            />
            <span>{{ r.label }}</span>
          </button>
        </div>
      </div>

      <!-- Refresh-now button — circular icon button (matches v1 design:
           n-button quaternary circle). Pairs visually with the theme-toggle
           and avatar buttons; distinguished from auto-refresh by being a
           one-shot action (no chevron, no state). -->
      <button
        class="icon-btn icon-btn--circle"
        :class="{ 'is-spinning': isRefreshing }"
        aria-label="Refresh data"
        title="Refresh data"
        @click="onRefresh"
      >
        <TfoIcon icon="carbon:renew" :size="18" />
      </button>

      <!-- Connection indicator -->
      <span
        class="conn-dot"
        :class="{ 'is-error': false }"
        title="Live connection"
        aria-label="Live connection status"
      />

      <!-- Theme toggle -->
      <button class="icon-btn icon-btn--circle" aria-label="Toggle theme" @click="toggleTheme">
        <TfoIcon :icon="resolvedTheme === 'dark' ? 'carbon:sun' : 'carbon:moon'" :size="18" />
      </button>

      <!-- Language selector — same pill design as auto-refresh -->
      <div class="topbar__menu-host">
        <button
          class="auto-refresh-btn"
          :class="{ 'is-active': currentLocale !== 'en' }"
          aria-label="Language"
          @click="langMenuOpen = !langMenuOpen"
        >
          <!-- no flag, just short code -->
          <span class="auto-refresh-btn__label">{{ currentLocale.toUpperCase() }}</span>
          <TfoIcon icon="carbon:chevron-down" :size="12" />
        </button>
        <div v-if="langMenuOpen" class="tfo-menu tfo-menu--narrow" @click.stop>
          <div class="tfo-menu__label">{{ $t('topbar.language') }}</div>
          <button
            v-for="opt in localeOptions"
            :key="opt.id"
            class="tfo-menu__item"
            :class="{ 'is-active': opt.active }"
            @click="selectLocale(opt.id)"
          >

            <span>{{ opt.label }}</span>
            <TfoIcon v-if="opt.active" icon="carbon:checkmark" :size="14" style="margin-left: auto" />
          </button>
        </div>
      </div>

      <!-- User avatar dropdown -->
      <div class="topbar__menu-host">
        <button
          class="icon-btn icon-btn--circle tfo-user-avatar-btn"
          :style="{ background: userAvatarGradient }"
          aria-label="Account menu"
          @click="userMenuOpen = !userMenuOpen"
        >
          <span class="tfo-user-avatar-initials">{{ userInitials }}</span>
        </button>
        <div v-if="userMenuOpen" class="tfo-menu tfo-menu--user" @click.stop>
          <!-- User header: avatar + info -->
          <div class="tfo-menu__user-head">
            <div class="tfo-menu__user-avatar" :style="{ background: userAvatarGradient }">
              {{ userInitials }}
            </div>
            <div class="tfo-menu__user-info">
              <div class="tfo-menu__user-name">{{ userDisplayName || 'Guest' }}</div>
              <div class="tfo-menu__user-email">{{ userEmail }}</div>
              <div class="tfo-menu__user-badges">
                <span class="tfo-menu__badge is-verified">
                  <TfoIcon icon="carbon:checkmark-filled" :size="10" />
                  Verified
                </span>
                <span class="tfo-menu__badge is-role">{{ userPrimaryRole }}</span>
              </div>
            </div>
          </div>
          <div class="tfo-menu__divider" />
          <button class="tfo-menu__item tfo-menu__item--rich" @click="gotoAccount('/account/profile')">
            <span class="tfo-menu__item-icon" style="background: linear-gradient(135deg, #8b5cf6, #7c3aed)">
              <TfoIcon icon="carbon:user-avatar" :size="16" />
            </span>
            <span class="tfo-menu__item-body">
              <span class="tfo-menu__item-label">My Profile</span>
              <span class="tfo-menu__item-desc">View and edit your profile</span>
            </span>
          </button>
          <button class="tfo-menu__item tfo-menu__item--rich" @click="gotoAccount('/account/preferences')">
            <span class="tfo-menu__item-icon" style="background: linear-gradient(135deg, #ec4899, #db2777)">
              <TfoIcon icon="carbon:settings-adjust" :size="16" />
            </span>
            <span class="tfo-menu__item-body">
              <span class="tfo-menu__item-label">Preferences</span>
              <span class="tfo-menu__item-desc">Customize your experience</span>
            </span>
          </button>
          <button class="tfo-menu__item tfo-menu__item--rich" @click="gotoAccount('/account/security')">
            <span class="tfo-menu__item-icon" style="background: linear-gradient(135deg, #3b82f6, #2563eb)">
              <TfoIcon icon="carbon:locked" :size="16" />
            </span>
            <span class="tfo-menu__item-body">
              <span class="tfo-menu__item-label">Security</span>
              <span class="tfo-menu__item-desc">Password and 2FA settings</span>
            </span>
          </button>
          <button class="tfo-menu__item tfo-menu__item--rich" @click="gotoAccount('/account/sessions')">
            <span class="tfo-menu__item-icon" style="background: linear-gradient(135deg, #a855f7, #9333ea)">
              <TfoIcon icon="carbon:time" :size="16" />
            </span>
            <span class="tfo-menu__item-body">
              <span class="tfo-menu__item-label">Sessions</span>
              <span class="tfo-menu__item-desc">Manage active sessions</span>
            </span>
          </button>
          <button class="tfo-menu__item tfo-menu__item--rich" @click="gotoAccount('/account/notifications')">
            <span class="tfo-menu__item-icon" style="background: linear-gradient(135deg, #10b981, #059669)">
              <TfoIcon icon="carbon:notification" :size="16" />
            </span>
            <span class="tfo-menu__item-body">
              <span class="tfo-menu__item-label">Notifications</span>
              <span class="tfo-menu__item-desc">Manage notification settings</span>
            </span>
          </button>
          <div class="tfo-menu__divider" />
          <button class="tfo-menu__item tfo-menu__item--rich" @click="gotoAccount('/coming-soon/help')">
            <span class="tfo-menu__item-icon" style="background: linear-gradient(135deg, #f59e0b, #d97706)">
              <TfoIcon icon="carbon:help" :size="16" />
            </span>
            <span class="tfo-menu__item-body">
              <span class="tfo-menu__item-label">Help & Support</span>
              <span class="tfo-menu__item-desc">Documentation and support</span>
            </span>
          </button>
          <div class="tfo-menu__divider" />
          <button class="tfo-menu__item tfo-menu__item--rich is-danger" @click="logout">
            <span class="tfo-menu__item-icon" style="background: linear-gradient(135deg, #ef4444, #dc2626)">
              <TfoIcon icon="carbon:logout" :size="16" />
            </span>
            <span class="tfo-menu__item-body">
              <span class="tfo-menu__item-label">Logout</span>
              <span class="tfo-menu__item-desc">Sign out of your account</span>
            </span>
          </button>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped src="@/platform/styles/components/_tfo-topbar.scss"></style>
