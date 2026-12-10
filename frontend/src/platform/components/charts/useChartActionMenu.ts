/* useChartActionMenu — single source for the chart "gear" actions dropdown.
 *
 * The same action menu (Alert · Configure Alert Channel — Share Public — Synch
 * Hover · Widget Properties · Show Query — Short Cut — Export JSON/CSV/XLS) is
 * rendered in BOTH the inline chart toolbar (`TfoChartToolbar`) AND the zoom
 * popup (`TfoChartZoomModal`). Building the `DropdownOption[]` here keeps the
 * two menus byte-for-byte identical so they can never drift.
 *
 * Styling classes (`tfo-ct-menu__*`, `tfo-ct-menu-item--on`) are global
 * (`styles/components/_tfo-chart-toolbar.scss` via globals.scss), so the menu
 * looks the same wherever the options are rendered.
 */
import { h } from 'vue'
import type { DropdownOption } from 'naive-ui'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'

/** Which menu items to show. Each defaults to visible unless set false. */
export interface ChartActionFlags {
  showAlert?: boolean
  showNotification?: boolean
  showShare?: boolean
  showHoverSync?: boolean
  showWidgetProps?: boolean
  showQueryEditor?: boolean
  /** Opt-in "Short Cut" (↗) — navigates to the chart's detail page. */
  showOpenDetails?: boolean
  openDetailsLabel?: string
  /** Export JSON / CSV / XLS group. */
  showExport?: boolean
}

/** Live toggle state → drives the "ON" chips on the relevant items. */
export interface ChartActionState {
  alertEnabled?: boolean
  isShared?: boolean
  hoverSyncEnabled?: boolean
  showProperties?: boolean
  queryEditorOpen?: boolean
}

/** Stable menu keys → the event each one triggers on its host component. */
export const CHART_ACTION_EVENT: Record<string, string> = {
  alert: 'toggle-alert',
  channels: 'toggle-notification',
  share: 'toggle-share',
  hover: 'toggle-hover-sync',
  props: 'toggle-widget-props',
  query: 'toggle-query-editor',
  shortcut: 'open-details',
  'export-json': 'export-json',
  'export-csv': 'export-csv',
  'export-xls': 'export-xls',
}

type MenuState = { active?: boolean; activeLabel?: string; hint?: string }

function menuItem(
  key: string,
  label: string,
  icon: string,
  state: MenuState = {},
): DropdownOption {
  return {
    key,
    icon: () => h(TfoIcon, { icon, size: 16 }),
    label: () =>
      h('span', { class: 'tfo-ct-menu__row' }, [
        h('span', { class: 'tfo-ct-menu__label' }, label),
        state.active
          ? h('span', { class: 'tfo-ct-menu__on' }, state.activeLabel ?? 'ON')
          : state.hint
            ? h('span', { class: 'tfo-ct-menu__hint' }, state.hint)
            : null,
      ]),
    props: state.active ? { class: 'tfo-ct-menu-item--on' } : undefined,
  }
}

/**
 * Build the grouped `DropdownOption[]` for the chart actions gear. Groups are
 * separated by dashed dividers; empty groups collapse out.
 */
export function buildChartActionMenu(
  flags: ChartActionFlags,
  state: ChartActionState = {},
): DropdownOption[] {
  const groups: DropdownOption[][] = []

  const alertGroup: DropdownOption[] = []
  if (flags.showAlert)
    alertGroup.push(menuItem('alert', 'Alert', 'alarm-add', { active: state.alertEnabled }))
  if (flags.showNotification)
    alertGroup.push(menuItem('channels', 'Configure Alert Channel', 'notification'))
  groups.push(alertGroup)

  const shareGroup: DropdownOption[] = []
  if (flags.showShare)
    shareGroup.push(
      menuItem('share', 'Share Public', state.isShared ? 'link' : 'share', {
        active: state.isShared,
      }),
    )
  groups.push(shareGroup)

  const viewGroup: DropdownOption[] = []
  if (flags.showHoverSync)
    viewGroup.push(
      menuItem('hover', 'Synch Hover', 'crosshair', { active: state.hoverSyncEnabled }),
    )
  if (flags.showWidgetProps)
    viewGroup.push(
      menuItem('props', 'Widget Properties', 'settings', { active: state.showProperties }),
    )
  if (flags.showQueryEditor)
    viewGroup.push(
      menuItem('query', 'Show Query', 'query-queue', { active: state.queryEditorOpen }),
    )
  groups.push(viewGroup)

  const shortcutGroup: DropdownOption[] = []
  if (flags.showOpenDetails)
    shortcutGroup.push(
      menuItem('shortcut', 'Short Cut', 'arrow-up-right', {
        hint: flags.openDetailsLabel ?? 'Open details',
      }),
    )
  groups.push(shortcutGroup)

  const exportGroup: DropdownOption[] = []
  if (flags.showExport) {
    exportGroup.push(menuItem('export-json', 'Export JSON Graph', 'json'))
    exportGroup.push(menuItem('export-csv', 'Export CSV Graph', 'data-table'))
    exportGroup.push(menuItem('export-xls', 'Export XLS Graph', 'document-export'))
  }
  groups.push(exportGroup)

  const out: DropdownOption[] = []
  for (const group of groups.filter((g) => g.length)) {
    if (out.length) out.push({ type: 'divider', key: `div-${out.length}` })
    out.push(...group)
  }
  return out
}
