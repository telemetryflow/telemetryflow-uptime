// createActionColumn — the GLOBAL builder for a datatable "Action" column.
// Encapsulates the TFO standard so every table renders row actions identically:
//
//   1. The column is ALWAYS pinned to the far right of horizontal scroll
//      (`fixed: 'right'`), center-aligned, header labeled "Action".
//   2. ≤ 2 actions  → inline icon buttons + tooltip (TfoTableActions).
//   3. > 2 actions  → an overflow (⋮) dropdown (TfoTableActionMenu), with a
//      dashed divider automatically inserted before the first destructive
//      (danger) action so Delete is visually separated + colored differently.
//
// Usage in a column list:
//   createActionColumn<Row>([
//     { key: 'view',   icon: 'magnify',   label: 'View' },
//     { key: 'edit',   icon: 'edit',      label: 'Edit' },
//     { key: 'delete', icon: 'trash-can', label: 'Delete', danger: true },
//   ], (key, row) => handle(key, row))
import { h } from 'vue'
import type { DataTableColumn } from 'naive-ui'
import TfoTableActions from './TfoTableActions.vue'
import TfoTableActionMenu, { type TableActionItem } from './TfoTableActionMenu.vue'

export interface RowAction {
  key: string
  /** Icon name (carbon:* or bare, resolved by TfoIcon). */
  icon: string
  label: string
  /** Destructive action (e.g. Delete) — colored red + separated by a divider. */
  danger?: boolean
  disabled?: boolean
}

export interface ActionColumnOptions {
  /** Column width in px. Defaults scale with the render mode. */
  width?: number
  /** Override the header label (default "Action"). */
  title?: string
  /** Force a render mode instead of auto-choosing by action count.
   *  'auto' (default): ≤2 → inline icon buttons, >2 → overflow (⋮) menu.
   *  'inline' / 'menu': force that style (use to keep related tables consistent). */
  mode?: 'auto' | 'inline' | 'menu'
}

const DEFAULT_INLINE_WIDTH = 100
const DEFAULT_MENU_WIDTH = 80

/**
 * Build the standard right-pinned Action column. Chooses inline icon buttons
 * (≤2 actions) or an overflow menu (>2) automatically.
 */
export function createActionColumn<T = Record<string, unknown>>(
  actions: RowAction[],
  onAction: (key: string, row: T) => void,
  options: ActionColumnOptions = {},
): DataTableColumn<T> {
  const useMenu =
    options.mode === 'menu' ? true : options.mode === 'inline' ? false : actions.length > 2
  const width = options.width ?? (useMenu ? DEFAULT_MENU_WIDTH : DEFAULT_INLINE_WIDTH)

  return {
    key: 'actions',
    title: options.title ?? 'Action',
    width,
    align: 'center',
    fixed: 'right',
    render: (row: T) => {
      if (!useMenu) {
        return h(TfoTableActions, {
          actions: actions.map((a) => ({
            key: a.key,
            icon: a.icon,
            label: a.label,
            variant: a.danger ? ('danger' as const) : ('default' as const),
            disabled: a.disabled,
          })),
          onAction: (key: string) => onAction(key, row),
        })
      }

      // Overflow menu: insert a dashed divider before the first danger action so
      // Delete is grouped apart from the safe actions above it.
      const items: TableActionItem[] = []
      let dividerInserted = false
      for (const a of actions) {
        if (a.danger && !dividerInserted) {
          items.push({ type: 'divider' })
          dividerInserted = true
        }
        items.push({
          key: a.key,
          label: a.label,
          icon: a.icon,
          danger: a.danger,
          disabled: a.disabled,
        })
      }

      return h(TfoTableActionMenu, {
        actions: items,
        onAction: (key: string) => onAction(key, row),
      })
    },
  }
}
