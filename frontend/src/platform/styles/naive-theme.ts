// =============================================================================
// naive-theme.ts — TFO brand tokens → Naive UI GlobalThemeOverrides.
// Single source of truth: src/platform/styles/_tokens.scss. This file mirrors
// those SCSS values into a JS object so every n-* component inherits TFO
// teal/orange branding automatically.
// =============================================================================
// Design principles:
//   1. Brand colors are identical in light/dark (per telemetryflow.id identity)
//   2. Surface colors differ per theme (slate-900 dark / slate-50 light)
//   3. Border radius, fonts, success/warn/error match the design system
//   4. Charts/tables/forms inherit TFO aesthetics without per-component styling
// =============================================================================

import type { GlobalThemeOverrides } from 'naive-ui'

import { whiteLabelConfig } from '@/config'

// ----- Hex color utilities ---------------------------------------------------
/** Mix a hex color with white (amount 0..1) — tint for pressed states. */
function mix(hex: string, withColor: [number, number, number], amount: number): string {
  const m = hex.replace('#', '')
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  const [tr, tg, tb] = withColor
  const ch = (c: number, t: number) =>
    Math.round(c + (t - c) * amount)
      .toString(16)
      .padStart(2, '0')
  return `#${ch(r, tr)}${ch(g, tg)}${ch(b, tb)}`
}
const darken = (hex: string, amount: number) => mix(hex, [0, 0, 0], amount)
const lighten = (hex: string, amount: number) => mix(hex, [255, 255, 255], amount)
const rgb = (hex: string, alpha: number) => {
  const m = hex.replace('#', '')
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m
  return `rgba(${parseInt(full.slice(0, 2), 16)}, ${parseInt(full.slice(2, 4), 16)}, ${parseInt(full.slice(4, 6), 16)}, ${alpha})`
}

// ----- DataTable color override --------------------------------------------
// Naive UI's DataTable derives EVERY cell background (hover / striped / sorting,
// plus the modal + popover variants of each) by compositing
// common.cardColor / modalColor / popoverColor through seemly's color math. Those
// common colors are CSS vars (`var(--bg-card)`) so non-table Naive surfaces can
// switch palette live — but seemly CANNOT parse a `var(--*)` string and THROWS
// ("[seemly/rgba]: Invalid color value var(--bg-card)") while building the table
// theme, so the <n-data-table> never mounts (empty body on every datatable).
// Fix: pin every composited DataTable color key to a concrete hex so seemly never
// sees a var(). The real per-palette table look is still painted by
// _tfo-datatable.scss (!important, var-based), and all 8 palettes are covered
// because the crash was palette-independent. Non-table Naive surfaces keep their
// reactive var()s untouched.
function dataTableColors(c: {
  td: string
  tdHover: string
  tdStriped: string
  th: string
  thHover: string
  border: string
}) {
  return {
    tdColor: c.td,
    tdColorModal: c.td,
    tdColorPopover: c.td,
    tdColorHover: c.tdHover,
    tdColorHoverModal: c.tdHover,
    tdColorHoverPopover: c.tdHover,
    tdColorStriped: c.tdStriped,
    tdColorStripedModal: c.tdStriped,
    tdColorStripedPopover: c.tdStriped,
    tdColorSorting: c.tdStriped,
    tdColorSortingModal: c.tdStriped,
    tdColorSortingPopover: c.tdStriped,
    thColor: c.th,
    thColorModal: c.th,
    thColorPopover: c.th,
    thColorHover: c.thHover,
    thColorHoverModal: c.thHover,
    thColorHoverPopover: c.thHover,
    thColorSorting: c.thHover,
    thColorSortingModal: c.thHover,
    thColorSortingPopover: c.thHover,
    borderColor: c.border,
    borderColorModal: c.border,
    borderColorPopover: c.border,
  }
}

// ----- Shared brand values (identical in both themes) -----------------------
// Brand colors are WHITE-LABEL aware: TELEMETRYFLOW_THEME_PRIMARY_COLOR /
// TELEMETRYFLOW_THEME_ACCENT_COLOR (runtime-injected or build-time .env)
// rebrand every Naive UI component in BOTH light and dark mode. Hover/pressed
// variants are derived automatically (darken/lighten) from the brand hex.
const wl = whiteLabelConfig.theme ?? {}
const wlPrimary = wl.primaryColor || '#0d9488'
const wlAccent = wl.accentColor || '#646cff'
const BRAND = {
  primary: wlPrimary,
  primaryHover: darken(wlPrimary, 0.12),
  primaryPressed: lighten(wlPrimary, 0.10),
  primarySuppl: wlPrimary,
  secondary: '#f97316',
  accent: wlAccent,
  success: '#22c55e',
  warning: '#f59e0b',
  error: '#ef4444',
  info: '#06b6d4',
  maintenance: '#8b5cf6',
} as const

/** Brand hexes for external use (e.g. CSS variable overrides at startup). */
export const brandColors = { ...BRAND }
/** rgba helper exported for consumers that need brand tints. */
export const brandRgba = rgb

const FONTS = {
  body: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  display: '"Space Grotesk", "Inter", sans-serif',
  content: '"Sora", "Inter", sans-serif',
  brand: '"Roboto", "Inter", sans-serif',
  title: '"Roboto Mono", "JetBrains Mono", monospace',
  mono: '"JetBrains Mono", Menlo, monospace',
} as const

const RADIUS = {
  sm: '6px',
  md: '10px',
  lg: '16px',
} as const

// ----- Shared theme overrides (used by both light + dark) -------------------
const sharedOverrides: GlobalThemeOverrides = {
  common: {
    primaryColor: BRAND.primary,
    primaryColorHover: BRAND.primaryHover,
    primaryColorPressed: BRAND.primaryPressed,
    primaryColorSuppl: BRAND.primarySuppl,
    infoColor: BRAND.info,
    successColor: BRAND.success,
    warningColor: BRAND.warning,
    errorColor: BRAND.error,
    borderRadius: RADIUS.sm,
    borderRadiusSmall: '4px',
    fontFamily: FONTS.body,
    fontFamilyMono: FONTS.mono,
    fontWeightStrong: '600',
    // Standard TFO control height — matches native `.tfo-input` (38px) so inputs,
    // selects/dropdowns, date-pickers, buttons and cascaders all align globally.
    heightMedium: '38px',
  },
  Button: {
    borderRadiusMedium: RADIUS.sm,
    borderRadiusSmall: '4px',
    borderRadiusTiny: '4px',
    fontWeight: '500',
  },
  Tag: {
    fontWeightStrong: '700',
    borderRadius: '999px',
  },
  Card: {
    borderRadius: RADIUS.md,
  },
  Input: {
    borderRadius: RADIUS.sm,
  },
  Select: {
    borderRadius: RADIUS.sm,
  },
  DataTable: {
    borderRadius: RADIUS.md,
    fontSizeMedium: '13px',
    thFontWeight: '600',
    thColor: 'transparent',
  },
  Menu: {
    itemHeight: '38px',
    borderRadius: RADIUS.sm,
  },
  Dropdown: {
    borderRadius: RADIUS.md,
  },
  Tabs: {
    tabFontWeightActive: '600',
    // Segment-type tabs (used in Logs Discover) — visible rail background + contrast
    colorSegment: 'rgba(51, 65, 85, 0.5)',
    tabColorSegment: BRAND.primary,
    tabTextColorSegment: '#cbd5e1',
    tabTextColorActiveSegment: '#ffffff',
    tabTextColorHoverSegment: '#f1f5f9',
  },
  Modal: {
    borderRadius: RADIUS.md,
  },
  Drawer: {
    borderRadius: '0',
  },
}

// ----- Dark-specific overrides (DEFAULT for the platform) -------------------
export const darkThemeOverrides: GlobalThemeOverrides = {
  ...sharedOverrides,
  common: {
    ...sharedOverrides.common,
    // Surfaces/text/borders read the active COLOR THEME via CSS vars (set by
    // platform/styles/themes/* keyed on [data-tfo-palette][data-tfo-theme]), so
    // every Naive popover/modal/select/menu/table follows the chosen palette.
    bodyColor: 'var(--bg-primary)',
    // card/modal/popover/table colors MUST be concrete hex, NOT `var(--*)`.
    // Naive UI builds the DataTable's `self` theme by compositing
    // common.cardColor/modalColor/popoverColor through seemly (for every
    // hover/striped/sorting + modal/popover cell variant), and this runs EAGERLY
    // — before our DataTable overrides merge. seemly can't parse a CSS-var string
    // and THROWS "[seemly/rgba]: Invalid color value var(--bg-card)" during the
    // table's render, so the <n-data-table> never mounts (empty body on every
    // datatable). Palette reactivity is preserved for the components that USE
    // these surfaces directly (Card/Menu/Dropdown/Input keep their own
    // `color: var(--bg-*)` overrides below — direct use, no seemly math). The
    // real per-palette table look still comes from _tfo-datatable.scss
    // (!important). This covers all 8 palettes (the crash was palette-independent).
    cardColor: '#2c313c',
    modalColor: '#2c313c',
    popoverColor: '#2c313c',
    tableColor: '#2c313c',
    tableHeaderColor: '#353b45',
    textColorBase: 'var(--text-primary)',
    textColor1: 'var(--text-primary)',
    textColor2: 'var(--text-secondary)',
    textColor3: 'var(--text-tertiary)',
    textColorDisabled: '#64748b',
    placeholderColor: 'var(--text-tertiary)',
    dividerColor: '#353b45',
    borderColor: '#3e4451',
    hoverColor: rgb(BRAND.primary, 0.1),
    pressedColor: rgb(BRAND.primary, 0.18),
    tableColorHover: '#3a3f4b',
    inputColor: 'var(--bg-input)',
    inputColorDisabled: 'var(--bg-primary)',
    actionColor: 'var(--bg-section-head)',
    scrollbarColor: 'rgba(148, 163, 184, 0.3)',
    scrollbarColorHover: 'rgba(148, 163, 184, 0.5)',
  },
  Card: {
    color: 'var(--bg-card)',
    colorModal: 'var(--bg-card)',
    colorPopover: 'var(--bg-card)',
    borderColor: 'var(--border)',
  },
  Input: {
    color: 'var(--bg-input)',
    colorFocus: 'var(--bg-input)',
    border: '1px solid var(--border)',
    borderHover: '1px solid var(--border-hover)',
    borderFocus: `1px solid ${BRAND.primary}`,
    boxShadowFocus: `0 0 0 2px ${rgb(BRAND.primary, 0.18)}`,
    textColor: 'var(--text-primary)',
    placeholderColor: 'var(--text-tertiary)',
  },
  Select: {
    peers: {
      InternalSelection: {
        color: 'var(--bg-input)',
        colorActive: 'var(--bg-input)',
        border: '1px solid var(--border)',
        borderHover: '1px solid var(--border-hover)',
        borderActive: `1px solid ${BRAND.primary}`,
        borderFocus: `1px solid ${BRAND.primary}`,
        boxShadowFocus: `0 0 0 2px ${rgb(BRAND.primary, 0.18)}`,
        textColor: 'var(--text-primary)',
        placeholderColor: 'var(--text-tertiary)',
      },
    },
  },
  DataTable: {
    ...sharedOverrides.DataTable,
    // Dark (one-dark-pro) fallbacks — see dataTableColors() for why these are hex.
    ...dataTableColors({
      td: '#2c313c',
      tdHover: '#3a3f4b',
      tdStriped: '#31363f',
      th: '#353b45',
      thHover: '#3e4451',
      border: '#353b45',
    }),
    thTextColor: 'var(--text-tertiary)',
    tdTextColor: 'var(--text-primary)',
  },
  Menu: {
    color: 'var(--bg-card)',
    itemColorHover: rgb(BRAND.primary, 0.1),
    itemColorActive: rgb(BRAND.primary, 0.18),
    itemColorActiveHover: rgb(BRAND.primary, 0.22),
    itemTextColor: 'var(--text-secondary)',
    itemTextColorHover: 'var(--text-primary)',
    // Active text/icon must be a LIGHT brand tint in dark mode — raw
    // BRAND.primary is unreadable on dark surfaces for dark brand palettes.
    itemTextColorActive: lighten(BRAND.primary, 0.55),
    itemIconColor: 'var(--text-tertiary)',
    itemIconColorHover: 'var(--text-primary)',
    itemIconColorActive: lighten(BRAND.primary, 0.55),
  },
  Dropdown: {
    color: 'var(--bg-card)',
    optionColorHover: rgb(BRAND.primary, 0.1),
    optionColorActive: rgb(BRAND.primary, 0.18),
    optionTextColor: 'var(--text-secondary)',
    optionTextColorHover: 'var(--text-primary)',
  },
  Tabs: {
    tabTextColorLine: '#94a3b8',
    tabTextColorActiveLine: '#f1f5f9',
    tabTextColorHoverLine: '#cbd5e1',
    barColor: BRAND.primary,
    tabBorderColor: 'rgba(51, 65, 85, 0.6)',
    // Segment tabs — visible contrast in dark mode
    colorSegment: 'rgba(51, 65, 85, 0.5)',
    tabColorSegment: BRAND.primary,
    tabTextColorSegment: '#cbd5e1',
    tabTextColorActiveSegment: '#ffffff',
    tabTextColorHoverSegment: '#f1f5f9',
  },
}

// ----- Light-specific overrides ---------------------------------------------
export const lightThemeOverrides: GlobalThemeOverrides = {
  ...sharedOverrides,
  common: {
    ...sharedOverrides.common,
    // Light surfaces read the active COLOR THEME via CSS vars (same var names
    // as dark; they resolve per [data-tfo-palette][data-tfo-theme]). Keeps every
    // Naive surface in step with the chosen palette's light variant.
    bodyColor: 'var(--bg-primary)',
    // Concrete hex (not `var(--*)`) — see the dark-theme note: Naive composites
    // common.cardColor/modalColor/popoverColor eagerly for the DataTable theme
    // and seemly throws on a CSS-var string, so the table never mounts. Reactive
    // components keep their own `color: var(--bg-*)` overrides. Light fallbacks.
    cardColor: '#ffffff',
    modalColor: '#ffffff',
    popoverColor: '#ffffff',
    tableColor: '#ffffff',
    tableHeaderColor: '#ececed',
    textColorBase: 'var(--text-primary)',
    textColor1: 'var(--text-primary)',
    textColor2: 'var(--text-secondary)',
    textColor3: 'var(--text-tertiary)',
    textColorDisabled: '#94a3b8',
    placeholderColor: 'var(--text-tertiary)',
    dividerColor: '#ededee',
    borderColor: '#e5e5e6',
    hoverColor: rgb(BRAND.primary, 0.08),
    pressedColor: rgb(BRAND.primary, 0.14),
    tableColorHover: '#e5e5e6',
    inputColor: 'var(--bg-input)',
    inputColorDisabled: 'var(--bg-tertiary)',
    actionColor: 'var(--bg-section-head)',
  },
  Card: {
    color: 'var(--bg-card)',
    colorModal: 'var(--bg-card)',
    colorPopover: 'var(--bg-card)',
    borderColor: 'var(--border)',
  },
  Input: {
    color: 'var(--bg-input)',
    colorFocus: 'var(--bg-input)',
    border: '1px solid var(--border)',
    borderHover: '1px solid var(--border-hover)',
    borderFocus: `1px solid ${BRAND.primary}`,
    boxShadowFocus: `0 0 0 2px ${rgb(BRAND.primary, 0.18)}`,
    textColor: 'var(--text-primary)',
    placeholderColor: 'var(--text-tertiary)',
  },
  DataTable: {
    ...sharedOverrides.DataTable,
    // Light (one-light-pro) fallbacks — see dataTableColors() for why hex.
    ...dataTableColors({
      td: '#ffffff',
      tdHover: '#e5e5e6',
      tdStriped: '#f4f4f5',
      th: '#ececed',
      thHover: '#e0e0e2',
      border: '#ededee',
    }),
    thTextColor: 'var(--text-tertiary)',
    tdTextColor: 'var(--text-primary)',
  },
  Tabs: {
    ...sharedOverrides.Tabs,
    tabTextColorLine: '#64748b',
    tabTextColorActiveLine: BRAND.primary,
    tabTextColorHoverLine: '#475569',
    // Segment tabs — visible contrast in light mode
    colorSegment: '#e2e8f0',
    tabColorSegment: BRAND.primary,
    tabTextColorSegment: '#475569',
    tabTextColorActiveSegment: '#ffffff',
    tabTextColorHoverSegment: '#334155',
  },
}

// ----- Theme selection helper -----------------------------------------------
// Returns the Naive UI theme object (darkTheme from naive-ui, or null for light)
// Usage: const theme = useTheme(); <n-config-provider :theme="theme">
export async function getNaiveTheme(isDark: boolean) {
  if (isDark) {
    const { darkTheme } = await import('naive-ui')
    return darkTheme
  }
  return null
}
