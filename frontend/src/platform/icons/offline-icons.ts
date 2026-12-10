// =============================================================================
// Offline Iconify collections — restores the full v1 icon library WITHOUT any
// CDN/API call. Icon SVG data is bundled from @iconify-json/* packages and
// registered into @iconify/vue's local store, so <Icon>/TfoIcon resolve
// synchronously offline once a collection is registered.
//
// Carbon is the dominant set (used app-wide) → registered eagerly so the common
// case never waits. Larger/rarer sets (mdi, simple-icons, ph, ion, logos) load
// lazily as separate chunks the first time an icon from them is requested.
// =============================================================================
import { addCollection } from '@iconify/vue'
import carbon from '@iconify-json/carbon/icons.json'

// Eager: carbon covers the vast majority of usages.
addCollection(carbon as never)

// loaded: prefix is added ONLY after addCollection() completes.
const loaded = new Set<string>(['carbon'])
// inflight: shared promise per prefix so concurrent callers all wait for the same load.
const inflight = new Map<string, Promise<void>>()

const loaders: Record<string, () => Promise<Record<string, unknown>>> = {
  mdi: () => import('@iconify-json/mdi/icons.json'),
  'simple-icons': () => import('@iconify-json/simple-icons/icons.json'),
  ph: () => import('@iconify-json/ph/icons.json'),
  ion: () => import('@iconify-json/ion/icons.json'),
  logos: () => import('@iconify-json/logos/icons.json'),
}

/**
 * Load + register the collection for `prefix` (once). No-op for unknown prefixes.
 * All concurrent callers share the same in-flight promise so `addCollection` is
 * guaranteed to have run before any caller's `.then()` fires.
 */
export function ensureIconCollection(prefix: string): Promise<void> {
  if (loaded.has(prefix) || !loaders[prefix]) return Promise.resolve()
  if (inflight.has(prefix)) return inflight.get(prefix)!
  const p = (async () => {
    try {
      const mod = await loaders[prefix]()
      addCollection((mod.default ?? mod) as never)
      loaded.add(prefix)
    } catch {
      // Allow a later retry by not adding to loaded.
    } finally {
      inflight.delete(prefix)
    }
  })()
  inflight.set(prefix, p)
  return p
}

/** True when the collection for `prefix` is registered and ready to render. */
export function isCollectionReady(prefix: string): boolean {
  return loaded.has(prefix)
}
