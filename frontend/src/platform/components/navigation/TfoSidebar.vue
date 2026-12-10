<script setup lang="ts">
// TfoSidebar — config-driven sidebar. Renders the 8 capability domains from
// nav-manifest. Per NEW-MENUS.md (revised):
//   §1  Centered brand (favicon + wordmark)
//   §3  Flyout dropdown on the right
//   §7  Click submenu to PIN flyout open (one pinned at a time; clicking
//       another product unpin the first)
//   §8  Collapsed state = favicon width (64px); flyout min-width 240px
//   §9  ONE COLUMN flyout — sorted by menu number, vertical only
//   §10 Every item carries a Carbon SVG icon
//
// NO <style> block — styles live in src/platform/styles/components/_tfo-sidebar.scss
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { storeToRefs } from 'pinia'
import { NAV, type NavProduct } from '@/platform/navigation/nav-manifest'
import { navKey } from '@/platform/navigation/nav-i18n'
import { useLayoutStore } from '@/platform/stores/layout'
import { useEntitlementStore } from '@/store/entitlement'
import { useAuthStore } from '@/store'
import TfoLogo from '@/platform/components/logo/TfoLogo.vue'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
// Translate a hardcoded manifest label via its `nav.*` key, falling back to the
// English literal itself (also covered by vue-i18n fallbackLocale: 'en').
const navT = (label: string): string => t(navKey(label), label)
const layoutStore = useLayoutStore()
const { state: layoutState, mobileSidebarOpen } = storeToRefs(layoutStore)

// Entitlement-gated nav: products/children flagged with an `entitlement` code
// are hidden unless the org's plan includes that subscription feature (e.g.
// "incident_response" for the paid IRM section). Backend FeatureGuard is the
// source of truth; this only hides the menu link.
const entitlementStore = useEntitlementStore()
onMounted(() => void entitlementStore.load())
function isEntitled(code?: string): boolean {
  return !code || entitlementStore.hasFeature(code)
}

// Permission-gated nav (RBAC): a menu item is hidden unless the current user
// holds the "read" permission its route requires. The required permission is
// read from the route record's `meta.requiredPermissions` (the SAME source the
// router `beforeEach` guard enforces) — so the nav never shows a link the user
// would be bounced off. Items whose route declares no permission stay visible;
// super administrators hold every permission and therefore see everything.
const authStore = useAuthStore()
function requiredPermsFor(to?: string): string[] {
  if (!to) return []
  try {
    const perms = router.resolve(to)?.meta?.requiredPermissions
    return Array.isArray(perms) ? (perms as string[]) : []
  } catch {
    return []
  }
}
function isAllowed(to?: string): boolean {
  const perms = requiredPermsFor(to)
  return perms.length === 0 || authStore.hasAnyPermission(perms)
}
type NavChildLike = { divider?: true; entitlement?: string; to?: string }
function childVisible(c: NavChildLike): boolean {
  if ('divider' in c) return true
  return isEntitled(c.entitlement) && isAllowed(c.to)
}
// Drop leading/trailing and consecutive dividers left behind after filtering.
function cleanDividers<T extends NavChildLike>(children: T[]): T[] {
  const out: T[] = []
  for (const c of children) {
    if ('divider' in c && (out.length === 0 || 'divider' in out[out.length - 1])) continue
    out.push(c)
  }
  while (out.length && 'divider' in out[out.length - 1]) out.pop()
  return out
}

const visibleNav = computed(() =>
  NAV.map((d) => {
    const products = d.products
      .filter((p) => isEntitled(p.entitlement))
      .map((p) => {
        const filtered = p.children
          ? cleanDividers(p.children.filter((c) => childVisible(c as NavChildLike)))
          : undefined
        const children = filtered && filtered.length ? filtered : undefined
        return { ...p, children }
      })
      // Keep a product when its own route is permitted, OR it still has at least
      // one visible (non-divider) child to reach.
      .filter(
        (p) =>
          isAllowed(p.to) ||
          !!p.children?.some((c) => !('divider' in (c as NavChildLike))),
      )
    return { ...d, products }
  }).filter((d) => d.products.length > 0),
)

// Track which domains are expanded. Use a plain reactive ref + replace the
// entire Set on mutation (NOT in-place .add/.delete which Vue's ref<Set>
// doesn't reliably track for re-renders).
// ALL domains start OPEN so every menu item is visible by default.
const ALL_DOMAIN_IDS = NAV.map((d) => d.id)
const openDomains = ref<Set<string>>(new Set(ALL_DOMAIN_IDS))

const pinnedFlyout = ref<string | null>(null)
const hoverFlyout = ref<string | null>(null)
const flyoutPos = ref<{ top: number; left: number }>({ top: 0, left: 0 })

const collapsed = computed(() => layoutState.value.sidebarCollapsed)

// The currently visible flyout = pinned wins, else hovered
const visibleFlyout = computed(() => pinnedFlyout.value ?? hoverFlyout.value ?? null)

function toggleDomain(id: string) {
  // Create a NEW Set so ref change detection fires reliably.
  const next = new Set(openDomains.value)
  if (next.has(id)) {
    next.delete(id)
  } else {
    next.add(id)
  }
  openDomains.value = next // triggers reactivity — Vue sees a new value
}

function isDomainOpen(id: string): boolean {
  // When collapsed, always show items (icon-only mode).
  if (collapsed.value) return true
  return openDomains.value.has(id)
}

// A nav target is "active" when it prefixes the current route (ignoring the
// coming-soon placeholder).
function routeMatches(to?: string): boolean {
  return !!to && to !== '/coming-soon' && route.path.startsWith(to)
}

// The main-menu product stays highlighted across its WHOLE subtree, not only on
// its own `to`. Many products point `to` a specific first child (e.g. AI Observ
// → /signals/ai-obs/traces), so a bare startsWith(p.to) would drop the highlight
// on sibling child pages (Metrics, Playground, …) — leaving the user with no
// active item in the main menu ("rancu dari menu utama"). Also match any child
// / grandchild route so the product reflects the active feature consistently.
function isProductActive(p: NavProduct): boolean {
  if (routeMatches(p.to)) return true
  for (const c of p.children ?? []) {
    const ci = c as { to?: string; children?: { to?: string }[] }
    if (routeMatches(ci.to)) return true
    for (const gc of ci.children ?? []) if (routeMatches(gc.to)) return true
  }
  return false
}

function hasChildren(p: NavProduct): boolean {
  return !!p.children && p.children.length > 0
}

// Position flyout — ALWAYS on the RIGHT of the side menu per user directive.
// Includes viewport boundary checking so the flyout never overflows:
//   • Horizontal: if right side doesn't fit, flip to LEFT of the item
//   • Vertical: estimate actual flyout height from child count so we don't
//     over-clamp (was using max 480px which pushed Platform flyout way up)
function positionFlyoutFor(el: HTMLElement, childCount = 0) {
  const rect = el.getBoundingClientRect()
  const GAP = 8
  const FLYOUT_MIN_W = 240
  const VW = window.innerWidth
  const VH = window.innerHeight
  const MARGIN = 16

  // Estimate actual flyout height: header ~44px + items ~34px each + padding 16px
  const estimatedH = Math.min(480, 60 + childCount * 34)

  // ── Horizontal ──
  let left = rect.right + GAP
  if (left + FLYOUT_MIN_W > VW - MARGIN) {
    left = rect.left - GAP - FLYOUT_MIN_W
    if (left < MARGIN) {
      left = Math.max(MARGIN, VW - FLYOUT_MIN_W - MARGIN)
    }
  }

  // ── Vertical ──
  // Anchor to the clicked item's top. Only shift up if the flyout would
  // overflow the viewport bottom — and only by the overflow amount, not
  // all the way to the top.
  let top = rect.top
  const overflow = top + estimatedH - (VH - MARGIN)
  if (overflow > 0) {
    top -= overflow // shift up by exactly the overflow amount
  }
  // Never go above the top margin
  if (top < MARGIN) top = MARGIN

  flyoutPos.value = { top, left }
}

// Hover preview — only if no other product is pinned
function onProductEnter(product: NavProduct, event: MouseEvent) {
  if (!hasChildren(product)) return
  if (pinnedFlyout.value && pinnedFlyout.value !== product.id) return
  hoverFlyout.value = product.id
  const el = event.currentTarget as HTMLElement
  positionFlyoutFor(el, product.children?.length ?? 0)
}

function onProductLeave(product: NavProduct) {
  if (hoverFlyout.value === product.id) {
    hoverFlyout.value = null
  }
}

// §7 — Click product behavior:
//   • Products WITH children → NAVIGATE to the product page AND pin the
//     flyout open so children are visible.
//   • Products WITHOUT children → just navigate (RouterLink default).
//   • Clicking the sub-caret (chevron) → toggle pin WITHOUT navigating.
//
// CRITICAL: event.currentTarget is null inside async callbacks (rAF, setTimeout).
// We must capture the element reference synchronously BEFORE the callback.
function onProductClick(product: NavProduct, event: MouseEvent) {
  if (!hasChildren(product)) return // let RouterLink navigate normally

  // Capture element NOW — event.currentTarget becomes null after this handler
  const el = event.currentTarget as HTMLElement

  // If the click landed specifically on the sub-caret (chevron), toggle pin
  // WITHOUT navigating — lets users browse children without leaving current page.
  const target = event.target as HTMLElement
  if (target.closest('.sub-caret')) {
    event.preventDefault()
    event.stopPropagation()
    togglePin(product.id, el)
    return
  }

  // Normal click on product → navigate (RouterLink) + pin flyout.
  // Do everything SYNCHRONOUSLY — no requestAnimationFrame (which loses
  // the element reference and races with the route watcher).
  togglePin(product.id, el)
}

function togglePin(productId: string, el: HTMLElement) {
  // Find the product to get its child count for height estimation
  let childCount = 0
  for (const d of NAV) {
    const p = d.products.find((p) => p.id === productId)
    if (p) {
      childCount = p.children?.length ?? 0
      break
    }
  }
  if (pinnedFlyout.value === productId) {
    pinnedFlyout.value = null
  } else {
    pinnedFlyout.value = productId
    hoverFlyout.value = null
    positionFlyoutFor(el, childCount)
  }
}

// Click-outside handler — clears pin and closes flyout.
// Only fires when the click is OUTSIDE both the flyout AND the sidebar.
function onDocumentClick(e: MouseEvent) {
  const target = e.target as HTMLElement | null
  if (!target) return
  if (target.closest('.nav-flyout')) return
  if (target.closest('.nav-mega')) return // keep the tree overlay open
  if (target.closest('.sidebar')) return // keep pin when clicking inside sidebar
  pinnedFlyout.value = null
  hoverFlyout.value = null
  megaOpen.value = false
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick, true)
})

// Route change handler — only close the mobile sidebar. Do NOT clear
// pinnedFlyout here (it was being cleared before the pin even rendered,
// which caused the flyout to vanish instantly). The pin is managed by
// explicit click actions + click-outside handler instead.
watch(
  () => route.path,
  () => {
    layoutStore.toggleMobileSidebar(false)
    closeMega() // navigating away closes the tree overlay
  },
)

function toggleSidebar() {
  // Toggling collapse closes BOTH the tree overlay and any pinned/hover flyout
  // (a flyout pinned while expanded must not linger once collapsed).
  closeMega()
  pinnedFlyout.value = null
  hoverFlyout.value = null
  if (window.innerWidth <= 992) {
    layoutStore.toggleMobileSidebar()
  } else {
    layoutStore.toggleSidebar()
  }
}

function closeMobileSidebar() {
  layoutStore.toggleMobileSidebar(false)
}

const currentFlyout = computed(() => {
  if (!visibleFlyout.value) return null
  for (const d of visibleNav.value) {
    const p = d.products.find((p) => p.id === visibleFlyout.value)
    if (p) return { domain: d, product: p }
  }
  return null
})

function onFlyoutLeave() {
  if (hoverFlyout.value) hoverFlyout.value = null
}

// ── Collapsed mega-overlay (grouped TREE) ───────────────────────────────────
// Hidden-sidebar redesign: when the sidebar is COLLAPSED, the rail shows only
// the capability-domain icons (not every product — that was "too many icons").
// Clicking a domain icon opens a WIDE grouped tree panel (all domains as
// columns, products as expandable folders → child leaves with dashed guides)
// teleported over the content, focused on the clicked domain. It closes on
// navigate, click-outside, Esc, or expanding the sidebar. The normal expanded
// 240px list + hover flyout are untouched (this path only runs when collapsed).
const megaOpen = ref(false)
const megaFocusDomain = ref<string | null>(null)
const openFolders = ref<Set<string>>(new Set())
// Viewport `top` (px) where the overlay docks — aligned to the clicked rail icon.
const megaTop = ref<number | null>(null)

function topbarPx(): number {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--topbar-h')
  const n = parseInt(v, 10)
  return Number.isFinite(n) ? n : 56
}

// The overlay shows ONLY the clicked domain (one group), not every domain.
const megaDomain = computed(() =>
  megaFocusDomain.value
    ? (visibleNav.value.find((d) => d.id === megaFocusDomain.value) ?? null)
    : null,
)
function domainFolderIds(domainId: string | null): string[] {
  const d = visibleNav.value.find((x) => x.id === domainId)
  if (!d) return []
  return d.products.filter((p) => hasChildren(p)).map((p) => p.id)
}
function openMega(domainId: string | null, el?: HTMLElement) {
  megaFocusDomain.value = domainId
  // Expand every folder of the clicked group by default.
  openFolders.value = new Set(domainFolderIds(domainId))
  // Clear any expanded-mode flyout so it can't linger behind the tree overlay.
  pinnedFlyout.value = null
  hoverFlyout.value = null
  // Dock the overlay top to the clicked rail icon. Clamp so an icon near the
  // bottom still leaves a reasonable panel height (shift up, never above the
  // topbar / brand).
  if (el) {
    const rect = el.getBoundingClientRect()
    const vh = window.innerHeight
    const tb = topbarPx()
    const MIN_PANEL = 300
    const GAP = 16
    let top = rect.top
    const maxTop = vh - MIN_PANEL - GAP
    if (top > maxTop) top = maxTop
    if (top < tb) top = tb
    megaTop.value = Math.round(top)
  }
  megaOpen.value = true
}
// Inline position/height: top = clicked icon, max-height fits the monitor.
const megaStyle = computed(() => {
  if (megaTop.value == null) return undefined
  return {
    top: `${megaTop.value}px`,
    maxHeight: `calc(100dvh - ${megaTop.value}px - 16px)`,
  }
})
function closeMega() {
  megaOpen.value = false
}
function toggleFolder(id: string) {
  const next = new Set(openFolders.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  openFolders.value = next // new Set → reliable ref reactivity
}
function isFolderOpen(id: string): boolean {
  return openFolders.value.has(id)
}
// Rail domain-icon click: collapsed → toggle the wide tree overlay (focused on
// the clicked domain); expanded → the original expand/collapse of the domain.
function onDomainHeadClick(domainId: string, event: MouseEvent) {
  if (collapsed.value) {
    if (megaOpen.value && megaFocusDomain.value === domainId) closeMega()
    else openMega(domainId, event.currentTarget as HTMLElement)
  } else {
    toggleDomain(domainId)
  }
}
function domainHasActive(domain: { products: NavProduct[] }): boolean {
  return domain.products.some((p) => isProductActive(p))
}
// Distinct per-domain colors so the collapsed rail icons are easy to tell apart.
const DOMAIN_COLORS: Record<string, string> = {
  ai: '#8b5cf6', // violet
  visualization: '#3b82f6', // blue
  signals: '#0ea5a4', // teal
  network: '#6366f1', // indigo
  data: '#f59e0b', // amber
  synthetic: '#10b981', // green
  operations: '#f43f5e', // rose
  platform: '#64748b', // slate
}
function domainColor(id: string): string {
  return DOMAIN_COLORS[id] ?? 'var(--primary)'
}
function onMegaKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && megaOpen.value) closeMega()
}
onMounted(() => document.addEventListener('keydown', onMegaKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onMegaKeydown))
</script>

<template>
  <!-- Mobile backdrop -->
  <div
    class="sidebar-backdrop mobile-only"
    :class="{ 'is-open': mobileSidebarOpen }"
    @click="closeMobileSidebar"
  />

  <aside class="sidebar" :class="{ 'is-mobile-open': mobileSidebarOpen }">
    <!-- Brand — centered favicon + wordmark per spec §1.
         Uses the official TFO icon (teal spokes + orange endpoints). -->
    <RouterLink to="/" class="sidebar__brand">
      <TfoLogo variant="inline" :size="30" :show-word="!collapsed" :show-version="!collapsed" />
    </RouterLink>

    <!-- Nav -->
    <nav class="sidebar__nav">
      <!-- OVERVIEW — standalone top entry, routes to /home (the overview dashboard).
           Shares the Group Menu Header treatment (.nav-domain__head) for visual
           consistency with the 8 capability domains. -->
      <RouterLink
        to="/home"
        class="nav-domain__head nav-overview"
        :class="{ 'is-active': route.path === '/home' || route.path === '/' }"
        :title="navT('Overview')"
        :style="collapsed ? { color: 'var(--primary)' } : undefined"
      >
        <TfoIcon icon="carbon:home" :size="collapsed ? 24 : 14" :style="{ color: 'var(--primary)' }" />
        <span class="label">{{ navT('Overview') }}</span>
      </RouterLink>

      <template v-for="domain in visibleNav" :key="domain.id">
        <div class="nav-domain" :class="{ 'is-open': isDomainOpen(domain.id) }">
          <button
            class="nav-domain__head"
            :class="{
              'is-mega-open': collapsed && megaOpen && megaFocusDomain === domain.id,
              'is-active-domain': collapsed && domainHasActive(domain),
            }"
            :aria-expanded="collapsed ? megaOpen && megaFocusDomain === domain.id : isDomainOpen(domain.id)"
            :title="collapsed ? navT(domain.label) : undefined"
            :style="collapsed ? { color: domainColor(domain.id) } : undefined"
            @click="onDomainHeadClick(domain.id, $event)"
          >
            <TfoIcon
              :icon="domain.icon"
              :size="collapsed ? 24 : 14"
              :style="{ color: domainColor(domain.id) }"
            />
            <span class="label">{{ navT(domain.label) }}</span>
            <TfoIcon icon="carbon:chevron-right" :size="14" class="caret" />
          </button>

          <RouterLink
            v-for="product in domain.products"
            :key="product.id"
            :to="product.to"
            class="nav-item"
            :class="{
              'is-active': isProductActive(product),
              'has-children': hasChildren(product),
              'is-pinned': pinnedFlyout === product.id,
              'is-hovered': hoverFlyout === product.id,
            }"
            @mouseenter="onProductEnter(product, $event)"
            @mouseleave="onProductLeave(product)"
            @click="onProductClick(product, $event)"
          >
            <TfoIcon :icon="product.icon" :size="14" :class="{ 'is-colored': product.colored }" />
            <span class="label">{{ navT(product.label) }}</span>
            <span v-if="product.badge === 'new'" class="pill">NEW</span>
            <TfoIcon
              v-if="hasChildren(product)"
              icon="carbon:chevron-right"
              :size="12"
              class="sub-caret"
            />
          </RouterLink>
        </div>
      </template>
    </nav>

    <!-- Foot: collapse toggle (desktop only).
         Per spec: icon-only (no "Collapse" text). [<-] when expanded
         (click to hide panel), [->] when collapsed (click to unhide panel). -->
    <div class="sidebar__foot desktop-only">
      <button
        class="sidebar__toggle"
        :title="collapsed ? navT('Unhide panel') : navT('Hide Panel')"
        :aria-label="collapsed ? navT('Unhide panel') : navT('Hide Panel')"
        @click="toggleSidebar"
      >
        <TfoIcon
          :icon="collapsed ? 'carbon:side-panel-open' : 'carbon:side-panel-close'"
          :size="18"
        />
        <span v-if="!collapsed" class="sidebar__toggle-label">{{ navT('Hide Panel') }}</span>
      </button>
    </div>

    <!-- User avatar shortcut removed — user avatar lives in the topbar
         (top-right) per NEW-MENUS.md §TOP BAR.8. No duplicate in sidebar. -->
  </aside>

  <!-- Flyout dropdown (teleport to body so it isn't clipped by sidebar overflow) -->
  <Teleport to="body">
    <div
      v-if="currentFlyout"
      class="nav-flyout"
      :class="{ 'is-pinned': pinnedFlyout === currentFlyout.product.id }"
      :style="{ top: flyoutPos.top + 'px', left: flyoutPos.left + 'px' }"
      @mouseleave="onFlyoutLeave"
    >
      <div class="nav-flyout__header">
        <span class="nav-flyout__domain">{{ navT(currentFlyout.domain.label) }}</span>
        <span class="nav-flyout__sep">·</span>
        <span class="nav-flyout__product">{{ navT(currentFlyout.product.label) }}</span>
        <TfoIcon
          v-if="pinnedFlyout === currentFlyout.product.id"
          icon="carbon:pin-filled"
          :size="12"
          class="nav-flyout__pin"
        />
      </div>
      <!-- §9: ALWAYS 1 column, sorted by menu number, vertical fill -->
      <div class="nav-flyout__grid">
        <template v-for="(child, idx) in currentFlyout.product.children" :key="idx">
          <div v-if="'divider' in child" class="nav-flyout__divider" />
          <RouterLink v-else :to="child.to" class="nav-flyout__item">
            <TfoIcon :icon="child.icon" :size="14" />
            <span>{{ navT(child.label) }}</span>
          </RouterLink>
        </template>
      </div>
    </div>
  </Teleport>

  <!-- Collapsed overlay: TREE of ONLY the clicked group (one domain).
       Teleported to body, docked to the right of the 64px rail. -->
  <Teleport to="body">
    <div v-if="collapsed && megaOpen && megaDomain" class="nav-mega" :style="megaStyle" @mousedown.stop>
      <header class="nav-mega__bar">
        <span class="nav-mega__title" :style="{ '--mega-accent': domainColor(megaDomain.id) }">
          <TfoIcon :icon="megaDomain.icon" :size="16" :style="{ color: domainColor(megaDomain.id) }" />
          <span class="nav-mega__titlelabel">{{ navT(megaDomain.label) }}</span>
          <span class="nav-mega__count">{{ megaDomain.products.length }}</span>
        </span>
        <button
          class="nav-mega__close"
          :title="navT('Hide Panel')"
          :aria-label="navT('Hide Panel')"
          @click="closeMega"
        >
          <TfoIcon icon="carbon:side-panel-close" :size="18" />
        </button>
      </header>

      <div class="nav-mega__body">
        <template v-for="product in megaDomain.products" :key="product.id">
          <!-- Product WITH children → expandable folder -->
          <div v-if="hasChildren(product)" class="nav-mega__folder">
            <button
              class="nav-mega__folder-row"
              :class="{ 'is-active': isProductActive(product) }"
              :aria-expanded="isFolderOpen(product.id)"
              @click="toggleFolder(product.id)"
            >
              <TfoIcon
                icon="carbon:chevron-right"
                :size="12"
                class="nav-mega__fcaret"
                :class="{ 'is-open': isFolderOpen(product.id) }"
              />
              <TfoIcon
                :icon="product.icon"
                :size="14"
                :class="{ 'is-colored': product.colored }"
              />
              <span class="nav-mega__flabel">{{ navT(product.label) }}</span>
              <span v-if="product.badge === 'new'" class="pill">NEW</span>
            </button>

            <div v-show="isFolderOpen(product.id)" class="nav-mega__children">
              <template v-for="(child, idx) in product.children" :key="idx">
                <div v-if="'divider' in child" class="nav-mega__tree-divider" />
                <RouterLink
                  v-else
                  :to="child.to"
                  class="nav-mega__leaf"
                  :class="{ 'is-active': routeMatches(child.to) }"
                  @click="closeMega"
                >
                  <span class="nav-mega__guide" />
                  <TfoIcon :icon="child.icon" :size="14" :class="{ 'is-colored': child.colored }" />
                  <span class="nav-mega__leaflabel">{{ navT(child.label) }}</span>
                  <span v-if="child.badge === 'new'" class="pill">NEW</span>
                </RouterLink>
              </template>
            </div>
          </div>

          <!-- Product WITHOUT children → direct leaf link -->
          <RouterLink
            v-else
            :to="product.to"
            class="nav-mega__leaf-direct"
            :class="{ 'is-active': isProductActive(product) }"
            @click="closeMega"
          >
            <span class="nav-mega__leaf-dot" aria-hidden="true" />
            <TfoIcon :icon="product.icon" :size="14" :class="{ 'is-colored': product.colored }" />
            <span class="nav-mega__leaflabel">{{ navT(product.label) }}</span>
            <span v-if="product.badge === 'new'" class="pill">NEW</span>
          </RouterLink>
        </template>
      </div>
    </div>
  </Teleport>
</template>

<style scoped src="@/platform/styles/components/_tfo-sidebar.scss">
</style>
