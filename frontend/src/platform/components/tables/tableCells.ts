// tableCells — GLOBAL cell renderers for TfoDataTable column `render` functions.
// Keeps time/datetime cells consistent everywhere: a single `yyyy-mm-dd hh:mm:ss`
// format (timezone-aware) in the standard cell typography (Inter, 11.52px).
//
// Usage in a column:
//   { title: 'Last Seen', key: 'lastSeen', render: (row) => timeCell(row.lastSeen) }
import { h } from 'vue'
import { formatDateTime } from '@/utils/format'

/** Placeholder shown when a value is null/undefined/empty. */
const EMPTY = '—'

/**
 * Render a time/datetime table cell as `yyyy-mm-dd hh:mm:ss` (timezone-aware)
 * with the standard `.tfo-time-cell` typography. Accepts epoch ms, ISO string,
 * or Date. Nullish/invalid values render an em dash.
 */
export function timeCell(
  value: number | string | Date | null | undefined,
) {
  const text =
    value === null || value === undefined || value === ''
      ? EMPTY
      : formatDateTime(value)
  return h('span', { class: 'tfo-time-cell' }, text)
}
