// =============================================================================
// Layout Store — theme + sidebar + customizer + mobile state
// =============================================================================
// Inspinia-inspired pattern: a single Pinia store drives every layout
// attribute on <html>. Persisted to localStorage so the user's preferences
// survive reloads. We use TFO's data-tfo-theme + data-bs-theme attributes
// (Bootstrap 5.3 native dark mode + our TFO brand tokens).

import { defineStore } from 'pinia'
import { onMounted, ref, watch } from 'vue'
import { rt } from '@/config/runtime'

export type TfoTheme = 'dark' | 'light' | 'system'
export type SidebarSize = 'default' | 'collapsed'

/**
 * Editor-inspired COLOR THEME (palette). Combined with `theme` (dark|light) via
 * [data-tfo-palette][data-tfo-theme] on <html>; each palette ships its own
 * dark + light surface/text/border tokens in platform/styles/themes/. The TFO
 * brand teal accent is constant across every palette (brand identity).
 */
export type TfoPalette =
  | 'one-dark-pro'
  | 'one'
  | 'monokai'
  | 'one-monokai'
  | 'github'
  | 'dracula'
  | 'night-owl'
  | 'atom'

export const TFO_PALETTES: readonly TfoPalette[] = [
  'one-dark-pro',
  'one',
  'monokai',
  'one-monokai',
  'github',
  'dracula',
  'night-owl',
  'atom',
]

export const DEFAULT_TFO_PALETTE: TfoPalette = 'one-dark-pro'

/**
 * Per-mode palette defaults. The color theme (palette) is now chosen INDEPENDENTLY
 * for dark vs light mode — a user can run e.g. Dracula in the dark and GitHub in the
 * light. `paletteDark` drives the palette's DARK surface tokens when the resolved
 * color mode is dark; `paletteLight` drives the LIGHT tokens when it is light.
 */
// Same family by default: its dark variant is "One Dark Pro", its light variant
// is "One Light Pro" (see styles/themes/_one-dark-pro.scss).
export const DEFAULT_TFO_PALETTE_DARK: TfoPalette = 'one-dark-pro'
export const DEFAULT_TFO_PALETTE_LIGHT: TfoPalette = 'one-dark-pro'

const DEFAULT_TFO_THEME: TfoTheme = 'light'

/**
 * Deployment-level defaults, driven by env vars (project `TELEMETRYFLOW_*`
 * convention, resolved via rt() = runtime ConfigMap > build-time define >
 * fallback) so a whitelabel / brand deployment can ship its own default
 * appearance via its own .env / Docker build-arg / Helm ConfigMap value:
 *   • TELEMETRYFLOW_THEME_MODE        = dark | light | system   (initial color mode)
 *   • TELEMETRYFLOW_COLOR_THEME_DARK  = one-dark-pro | one | monokai | one-monokai |
 *                        github | dracula | night-owl | atom   (palette used in DARK mode)
 *   • TELEMETRYFLOW_COLOR_THEME_LIGHT = …same set…                (palette used in LIGHT mode)
 *   • TELEMETRYFLOW_COLOR_THEME       = legacy single-palette fallback for BOTH modes
 *                        (kept for backward compatibility; the two mode-specific vars win)
 * All are only the INITIAL defaults — a user's saved choice (localStorage) and the
 * in-app Appearance picker still take precedence on return visits.
 */
const resolveEnvTheme = (): TfoTheme => {
  const v = rt('TELEMETRYFLOW_THEME_MODE')
  return v === 'dark' || v === 'light' || v === 'system' ? v : DEFAULT_TFO_THEME
}

/** Legacy single-palette env, applied to whichever mode has no mode-specific value. */
const resolveLegacyEnvPalette = (): TfoPalette | undefined => {
  const v = rt('TELEMETRYFLOW_COLOR_THEME') as TfoPalette
  return TFO_PALETTES.includes(v) ? v : undefined
}

const resolveEnvPaletteDark = (): TfoPalette => {
  const v = rt('TELEMETRYFLOW_COLOR_THEME_DARK') as TfoPalette
  if (TFO_PALETTES.includes(v)) return v
  return resolveLegacyEnvPalette() ?? DEFAULT_TFO_PALETTE_DARK
}

const resolveEnvPaletteLight = (): TfoPalette => {
  const v = rt('TELEMETRYFLOW_COLOR_THEME_LIGHT') as TfoPalette
  if (TFO_PALETTES.includes(v)) return v
  return resolveLegacyEnvPalette() ?? DEFAULT_TFO_PALETTE_LIGHT
}

export interface LayoutState {
  theme: TfoTheme
  /** Palette (color theme) applied in DARK mode. */
  paletteDark: TfoPalette
  /** Palette (color theme) applied in LIGHT mode. */
  paletteLight: TfoPalette
  /** @deprecated legacy single palette — kept only to migrate old persisted state. */
  palette?: TfoPalette
  sidebarCollapsed: boolean
  customizerOpen: boolean
  mobileSidebarOpen: boolean
  commandPaletteOpen: boolean
  detailPanelOpen: boolean
  persona: Persona
}

export type Persona = 'all' | 'ITOM' | 'AIOps' | 'FinOps' | 'DevOps' | 'BizOps'

const INIT_STATE: LayoutState = {
  theme: resolveEnvTheme(),
  paletteDark: resolveEnvPaletteDark(),
  paletteLight: resolveEnvPaletteLight(),
  sidebarCollapsed: false,
  customizerOpen: false,
  commandPaletteOpen: false,
  detailPanelOpen: false,
  mobileSidebarOpen: false,
  persona: 'all',
}

const getSystemTheme = (): 'dark' | 'light' => {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

const resolveTheme = (t: TfoTheme): 'dark' | 'light' => (t === 'system' ? getSystemTheme() : t)

/** The palette to apply for a given resolved color mode. */
const activePaletteFor = (s: LayoutState, resolved: 'dark' | 'light'): TfoPalette =>
  resolved === 'dark'
    ? (s.paletteDark ?? DEFAULT_TFO_PALETTE_DARK)
    : (s.paletteLight ?? DEFAULT_TFO_PALETTE_LIGHT)

const applyAttributes = (s: LayoutState) => {
  if (typeof document === 'undefined') return
  const resolved = resolveTheme(s.theme)
  document.documentElement.setAttribute('data-tfo-theme', resolved)
  document.documentElement.setAttribute('data-bs-theme', resolved)
  document.documentElement.setAttribute('data-tfo-palette', activePaletteFor(s, resolved))
}

export const useLayoutStore = defineStore(
  'tfo-layout',
  () => {
    const state = ref<LayoutState>({ ...INIT_STATE })
    const customizerOpen = ref(false)
    const mobileSidebarOpen = ref(false)
    const commandPaletteOpen = ref(false)
    const detailPanelOpen = ref(false)

    // Current page's header title — set by TfoPageHeader, read by TfoTopbar so
    // the top bar title mirrors the page header (falls back to the nav label).
    const pageTitle = ref('')
    const setPageTitle = (title: string) => {
      pageTitle.value = title ?? ''
    }

    const resolvedTheme = ref<'dark' | 'light'>(resolveTheme(INIT_STATE.theme))

    const setTheme = (t: TfoTheme) => {
      state.value.theme = t
      resolvedTheme.value = resolveTheme(t)
    }

    const toggleTheme = () => {
      setTheme(resolvedTheme.value === 'dark' ? 'light' : 'dark')
    }

    // Migrate returning users: old persisted state carried a single `palette`.
    // Seed both mode-specific palettes from it (once), then drop the legacy field
    // so <html> always carries a valid per-mode palette.
    if (state.value.palette) {
      if (!state.value.paletteDark) state.value.paletteDark = state.value.palette
      if (!state.value.paletteLight) state.value.paletteLight = state.value.palette
      state.value.palette = undefined
    }
    if (!state.value.paletteDark) state.value.paletteDark = DEFAULT_TFO_PALETTE_DARK
    if (!state.value.paletteLight) state.value.paletteLight = DEFAULT_TFO_PALETTE_LIGHT

    const setPaletteDark = (p: TfoPalette) => {
      state.value.paletteDark = p
    }
    const setPaletteLight = (p: TfoPalette) => {
      state.value.paletteLight = p
    }
    /** Sets the palette for the CURRENTLY resolved color mode (dark or light). */
    const setPalette = (p: TfoPalette) => {
      if (resolvedTheme.value === 'dark') setPaletteDark(p)
      else setPaletteLight(p)
    }

    const toggleSidebar = () => {
      state.value.sidebarCollapsed = !state.value.sidebarCollapsed
    }

    const toggleCustomizer = () => {
      customizerOpen.value = !customizerOpen.value
    }

    const toggleMobileSidebar = (force?: boolean) => {
      mobileSidebarOpen.value = force ?? !mobileSidebarOpen.value
    }

    const toggleCommandPalette = (force?: boolean) => {
      commandPaletteOpen.value = force ?? !commandPaletteOpen.value
    }

    const toggleDetailPanel = (force?: boolean) => {
      detailPanelOpen.value = force ?? !detailPanelOpen.value
    }

    const setPersona = (p: Persona) => {
      state.value.persona = p
    }

    onMounted(() => {
      applyAttributes(state.value)
      // Listen to system theme changes when in 'system' mode
      if (window.matchMedia) {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
          if (state.value.theme === 'system') {
            resolvedTheme.value = getSystemTheme()
            // Re-apply so the per-mode palette follows the OS flip (state.theme
            // itself is unchanged, so the deep state watch won't fire).
            applyAttributes(state.value)
          }
        })
      }
    })

    watch(
      state,
      (s) => {
        applyAttributes(s)
      },
      { deep: true, immediate: true },
    )

    watch(
      () => state.value.theme,
      (t) => {
        resolvedTheme.value = resolveTheme(t)
      },
      { immediate: true },
    )

    return {
      state,
      customizerOpen,
      mobileSidebarOpen,
      commandPaletteOpen,
      detailPanelOpen,
      pageTitle,
      setPageTitle,
      resolvedTheme,
      setTheme,
      toggleTheme,
      setPalette,
      setPaletteDark,
      setPaletteLight,
      toggleSidebar,
      toggleCustomizer,
      toggleMobileSidebar,
      toggleCommandPalette,
      toggleDetailPanel,
      setPersona,
    }
  },
  {
    persist: {
      key: 'tfo-layout',
      storage: typeof window !== 'undefined' ? localStorage : undefined,
      pick: ['state'],
    },
  } as any,
)
