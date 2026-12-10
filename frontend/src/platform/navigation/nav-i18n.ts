// =============================================================================
// nav-i18n — map a nav-manifest label to its `nav.*` i18n key.
// =============================================================================
// The sidebar labels are hardcoded English data in `nav-manifest.ts` (kept as
// the source-of-truth strings that `useNavigation` also matches on). The RENDER
// layer wraps each label with `t(navKey(label), label)` so the sidebar + topbar
// title + breadcrumbs follow the active locale, while the English literal stays
// as the built-in fallback (also covered by vue-i18n `fallbackLocale: 'en'`).
//
// Identical labels collapse to ONE shared key (DRY): e.g. every "Traces",
// "Overview", "Metrics", "Events" across domains resolves to the same key and
// therefore one translation.
export function navKey(label: string): string {
  return (
    'nav.' +
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  )
}
