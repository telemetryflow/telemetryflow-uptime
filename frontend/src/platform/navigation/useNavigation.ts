// =============================================================================
// useNavigation — derive breadcrumbs, active domain, active product from route
// =============================================================================

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { FLAT_NAV, NAV } from './nav-manifest'
import { navKey } from './nav-i18n'

export function useNavigation() {
  const route = useRoute()
  const { t } = useI18n()
  // Translate a hardcoded manifest label via its `nav.*` key, falling back to
  // the English literal itself when the key is absent (also covered by
  // vue-i18n fallbackLocale: 'en'). Reactive to locale changes.
  const tr = (label: string): string => t(navKey(label), label)

  const activeDomain = computed(() => {
    const path = route.path
    for (const d of NAV) {
      for (const p of d.products) {
        if (path.startsWith(p.to) && p.to !== '/coming-soon') {
          return d
        }
      }
    }
    return NAV[0]
  })

  const activeProduct = computed(() => {
    const path = route.path
    let best: (typeof FLAT_NAV)[number] | null = null
    for (const p of FLAT_NAV) {
      if (p.to === '/coming-soon') continue
      if (path.startsWith(p.to) && (!best || p.to.length > best.to.length)) {
        best = p
      }
    }
    return best
  })

  // The active SIDE-MENU node for the current route — the deepest nav node
  // (product OR child) whose `to` is a prefix of the path. Drives the topbar
  // title (label) AND the default page-header icon (icon), so both mirror the
  // left menu independent of the page's own header.
  const activeNode = computed<{ label: string; icon?: string } | null>(() => {
    const path = route.path
    let best: { label: string; icon?: string } | null = null
    let bestLen = -1
    const consider = (to?: string, label?: string, icon?: string) => {
      if (!to || to === '/coming-soon' || !label) return
      if (path.startsWith(to) && to.length > bestLen) {
        bestLen = to.length
        best = { label, icon }
      }
    }
    for (const d of NAV) {
      for (const p of d.products) {
        consider(p.to, p.label, p.icon)
        for (const c of p.children ?? []) {
          const ci = c as { to?: string; label?: string; icon?: string; children?: { to?: string; label?: string; icon?: string }[] }
          consider(ci.to, ci.label, ci.icon) // dividers have no `to` → skipped
          for (const gc of ci.children ?? []) consider(gc.to, gc.label, gc.icon)
        }
      }
    }
    return best
  })
  // Translated active side-menu label (drives the topbar title). Reactive to
  // the active locale via `tr`.
  const activeLabel = computed<string | null>(() =>
    activeNode.value?.label ? tr(activeNode.value.label) : null,
  )
  const activeIcon = computed<string | null>(() => activeNode.value?.icon ?? null)
  // Translated label of the active product (topbar title fallback). `activeProduct`
  // itself stays the raw manifest object (its `.to` is used for route matching).
  const activeProductLabel = computed<string | null>(() =>
    activeProduct.value ? tr(activeProduct.value.label) : null,
  )

  const breadcrumbs = computed(() => {
    const crumbs: { label: string; to?: string }[] = []
    if (activeDomain.value) {
      crumbs.push({ label: tr(activeDomain.value.label) })
    }
    if (activeProduct.value) {
      crumbs.push({ label: tr(activeProduct.value.label), to: activeProduct.value.to })
    }
    if (route.meta?.title && route.meta.title !== activeProduct.value?.label) {
      crumbs.push({ label: String(route.meta.title) })
    }
    return crumbs
  })

  return {
    activeDomain,
    activeProduct,
    activeLabel,
    activeProductLabel,
    activeIcon,
    breadcrumbs,
    allDomains: NAV,
    flatNav: FLAT_NAV,
  }
}
