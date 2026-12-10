<script setup lang="ts">
// TfoDataTable — Naive UI n-data-table wrapper with:
//   1. Section header (title + icon + count badge + actions slot)
//   2. Auto-sortable columns — every column is sortable EXCEPT action columns
//      (key 'actions'/'action'/'operation') or columns marked `unsortable: true`.
//   3. Pagination dropdown (10/20/50/100/200/500 rows per page).
//   4. Optional built-in toolbar: client-side search, CSV/JSON export.
//   5. Optional clickable rows (emits `row-click`) + custom empty state.
//   6. Remote (server-side) pagination mode.
//
// All optional features default OFF — existing callers behave identically.
//
// External styles: src/platform/styles/components/_tfo-datatable.scss
import { computed, h, ref, useSlots } from 'vue'
import { NDataTable, NSelect, NInput, NButton, NPagination, type DataTableColumns, type PaginationProps } from 'naive-ui'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'
import TfoTableHeaderCell from '@/platform/components/tables/TfoTableHeaderCell.vue'
import TfoEmptyState from '@/platform/components/empty-state/TfoEmptyState.vue'
import { exportToCSV, exportToJSON, getExportFilename } from '@/utils/export'
import TfoCountBadge from '@/platform/components/badges/TfoCountBadge.vue'
import { TFO_PAGE_SIZES, TFO_DEFAULT_PAGE_SIZE } from '@/platform/components/tables/tableConfig'

/** Augmented column type — adds optional `unsortable` flag + `subtitle` caption. */
export type TfoDataTableColumns<T = Record<string, unknown>> = DataTableColumns<T> & {
  [k: number]: { unsortable?: boolean; subtitle?: string }
}

interface Props {
  /** Section header title. Omit to render bare table (no wrapper section). */
  title?: string
  /** Section header subtitle/description, rendered under the title. */
  subtitle?: string
  /** Section header icon (carbon:* name). */
  icon?: string
  /** Naive UI column specs. All columns become sortable unless their key is
   *  'actions'/'action'/'operation' OR they carry the custom `unsortable: true` flag. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: DataTableColumns<any>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rowKey?: (row: any) => string | number
  pageSize?: number
  pageSizes?: number[]
  /** Client-side pagination toggle. Default true. Set false for row-MERGED
   *  tables (rowSpan cell-merge across related rows): pagination can split a
   *  merge group across a page boundary, orphaning the anchor row and breaking
   *  the merge into a staircase. With it off, all rows render in one scrollable
   *  body (pair with `maxHeight`) so merge groups always stay contiguous. */
  paginated?: boolean
  loading?: boolean
  bordered?: boolean
  singleLine?: boolean
  maxHeight?: number | string
  /** Opt-in Naive UI flex-height mode: the table fills its (definite-height)
   *  flex parent and the body flexes. Requires an ancestor with a real height —
   *  otherwise the body collapses to 0. Leave false for the normal
   *  "natural height, capped at maxHeight, scroll beyond" behavior. */
  flexHeight?: boolean
  scrollX?: number | string
  /** Naive UI table density: 'small' | 'medium' | 'large' */
  size?: 'small' | 'medium' | 'large'
  /** Remote (server-side) pagination mode. When true, itemCount/page/pageSize come
   *  from props and page changes are emitted to the parent instead of slicing locally. */
  remote?: boolean
  /** Total item count from the server (remote mode only). */
  itemCount?: number
  /** Controlled current page (remote mode only). */
  page?: number
  /** Show a client-side search input above the table. */
  searchable?: boolean
  /** Column keys to match against when searching. Defaults to all non-action column keys. */
  searchColumns?: string[]
  /** Placeholder for the search input. */
  searchPlaceholder?: string
  /** Show CSV/JSON export buttons in the header. */
  exportable?: boolean
  /** Base filename (no extension) for exports. Timestamped automatically. */
  exportFilename?: string
  /** Optional sanitized/curated rows for CSV/JSON export. When provided, the
   *  built-in export uses THIS instead of the raw table data — use it to strip
   *  sensitive fields (e.g. API keys) while keeping the standard export buttons. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  exportData?: any[]
  /** Show a "N {countLabel}" badge next to the title. */
  showCount?: boolean
  /** Label after the count number, e.g. "metrics", "providers". */
  countLabel?: string
  /** Make rows clickable and emit `row-click`. */
  clickable?: boolean
  /** Custom empty-state icon (carbon:* name). */
  emptyIcon?: string
  /** Custom empty-state title. */
  emptyTitle?: string
  /** Custom empty-state body text. */
  emptyDescription?: string
  // ── Tree / hierarchical rows (optional passthrough to NDataTable) ──
  // Provide these to render a grouped/tree table (rows with a children array).
  // All are undefined by default → NDataTable behaves as a flat table.
  /** Key on each row holding its child rows (Naive UI default: 'children'). */
  childrenKey?: string
  /** Row indentation (px) per tree depth. */
  indent?: number
  /** Expand every tree row on first render. */
  defaultExpandAll?: boolean
  /** Controlled expanded row keys. */
  expandedRowKeys?: Array<string | number>
  /** Whether checking a parent cascades to children. */
  cascade?: boolean
  /** Controlled checked row keys (row selection). Pair with a `type:'selection'`
   *  column and `v-model:checked-row-keys`. */
  checkedRowKeys?: Array<string | number>
}

const props = withDefaults(defineProps<Props>(), {
  rowKey: (row: Record<string, unknown>) =>
    (row.id as string | number | undefined) ?? Math.random().toString(36).slice(2),
  pageSize: TFO_DEFAULT_PAGE_SIZE,
  pageSizes: () => [...TFO_PAGE_SIZES],
  paginated: true,
  loading: false,
  bordered: false,
  singleLine: false,
  size: 'small',
  searchable: false,
  exportable: false,
  showCount: false,
  clickable: false,
})

const emit = defineEmits<{
  'update:page': [page: number]
  'update:page-size': [size: number]
  'update:checked-row-keys': [keys: Array<string | number>]
  // Forwarded from NDataTable — lets a parent do controlled (remote) sorting,
  // e.g. a rowSpan-merged table that must sort by group, not by row.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  'update:sorter': [sorter: any]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  'row-click': [row: any]
}>()

const ACTION_KEYS = new Set(['actions', 'action', 'operation', 'ops'])
// Columns excluded from the client-side search bag. ONLY true action columns —
// NOT data columns that happen to be named 'operation'/'ops' (e.g. the trace
// operation-name column), which users legitimately search. Using ACTION_KEYS
// here previously dropped those values from the bag, so typing an operation name
// matched nothing and every row vanished ("search doesn't work").
const SEARCH_EXCLUDE_KEYS = new Set(['actions', 'action'])

/**
 * Clone columns and:
 *   1. Inject `sorter: 'default'` on every non-action column.
 *   2. GLOBAL STANDARD: when a column declares a `subtitle` (and its `title` is a
 *      plain string), render a two-line header (label + muted caption) via
 *      TfoTableHeaderCell — so any table gets the Metrics-style header/subheader
 *      without hand-wiring `h(TfoTableHeaderCell, …)` per view.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const resolvedColumns = computed<DataTableColumns<any>>(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (props.columns as Array<Record<string, any>>).map((col) => {
    const key = (col.key as string) ?? ''
    const isActionCol = ACTION_KEYS.has(key) || (col.unsortable as boolean) === true

    // Two-line header: only when a subtitle is given and title is a string.
    let next = col
    if (typeof col.subtitle === 'string' && col.subtitle && typeof col.title === 'string') {
      const label = col.title as string
      const caption = col.subtitle as string
      const align = (col.titleAlign ?? col.align) as 'left' | 'center' | 'right' | undefined
      const { subtitle: _omit, ...rest } = col
      next = {
        ...rest,
        title: () => h(TfoTableHeaderCell, { label, caption, align }),
      }
    }

    if (isActionCol || next.sorter !== undefined) {
      return next as never
    }
    return { ...next, sorter: 'default' } as never
  })
})

const currentPage = ref(1)
const currentPageSize = ref(props.pageSize)
const searchQuery = ref('')

const pageSizeOptions = computed(() =>
  props.pageSizes.map((n) => ({ label: `${n} / page`, value: n })),
)

// Deep-collect all primitive values reachable from a value (handles nested
// objects/arrays like `resource["service.name"]`) so search matches whatever a
// column actually displays — not just top-level `row[key]` primitives.
function collectSearchable(value: unknown, out: string[], depth = 0): void {
  if (value == null || depth > 6) return
  if (typeof value === 'object') {
    for (const v of Object.values(value as Record<string, unknown>)) {
      collectSearchable(v, out, depth + 1)
    }
  } else {
    out.push(String(value).toLowerCase())
  }
}

// Client-side search filter. With `searchColumns` it matches those column keys
// (nested-aware); otherwise it searches ALL row data except action columns.
const effectiveData = computed(() => {
  if (!props.searchable || !searchQuery.value.trim()) return props.data
  const q = searchQuery.value.trim().toLowerCase()
  const scoped =
    props.searchColumns && props.searchColumns.length ? props.searchColumns : null
  return props.data.filter((row) => {
    const bag: string[] = []
    if (scoped) {
      for (const c of scoped) collectSearchable((row as Record<string, unknown>)[c], bag)
    } else {
      // All columns except action-type ones.
      const rowObj = row as Record<string, unknown>
      const actionKeys = new Set<string>()
      for (const col of props.columns as Array<Record<string, any>>) {
        if (typeof col.key === 'string' && SEARCH_EXCLUDE_KEYS.has(col.key)) actionKeys.add(col.key)
      }
      for (const [k, v] of Object.entries(rowObj)) {
        if (actionKeys.has(k)) continue
        collectSearchable(v, bag)
      }
    }
    return bag.some((s) => s.includes(q))
  })
})

const renderPageSizeSelector = () =>
  h('div', { class: 'tfo-dt-page-size' }, [
    h(NSelect, {
      size: 'small',
      value: props.remote ? (props.pageSize ?? currentPageSize.value) : currentPageSize.value,
      options: pageSizeOptions.value,
      'onUpdate:value': (val: number) => {
        if (props.remote) {
          emit('update:page-size', val)
        } else {
          currentPageSize.value = val
          currentPage.value = 1
        }
      },
      style: 'width: 110px',
    }),
  ])

const pagination = computed<PaginationProps | false>(() => {
  // Row-merged tables opt out: no pagination so a rowSpan group never splits
  // across a page boundary (which orphans the anchor row and staircases).
  if (props.paginated === false) return false
  return {
  page: props.remote ? (props.page ?? currentPage.value) : currentPage.value,
  pageSize: props.remote ? (props.pageSize ?? currentPageSize.value) : currentPageSize.value,
  showSizePicker: false,
  pageSizes: props.pageSizes,
  itemCount: props.remote
    ? (props.itemCount ?? props.data.length)
    : effectiveData.value.length,
  prefix: ({ itemCount }: { itemCount: number | undefined }) =>
    h(TfoCountBadge, { count: itemCount ?? 0, label: 'items', seed: props.title || 'items' }),
  suffix: () => renderPageSizeSelector(),
  'onUpdate:page': (p: number) => {
    if (props.remote) emit('update:page', p)
    else currentPage.value = p
  },
  }
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function rowProps(row: any) {
  if (!props.clickable) return {}
  return {
    style: 'cursor: pointer',
    onClick: () => emit('row-click', row),
  }
}

function handleExport(format: 'csv' | 'json') {
  const base = props.exportFilename || 'export'
  const filename = getExportFilename(base)
  // Prefer caller-supplied sanitized rows over the raw table data.
  const rows = props.exportData ?? effectiveData.value
  if (format === 'json') exportToJSON(rows, filename)
  else exportToCSV(rows as Record<string, unknown>[], filename)
}

const tableProps = computed(() => ({
  columns: resolvedColumns.value,
  data: effectiveData.value,
  rowKey: props.rowKey,
  rowProps,
  pagination: pagination.value,
  loading: props.loading,
  bordered: props.bordered,
  singleLine: props.singleLine,
  remote: props.remote === true,
  // flex-height (fill a definite-height flex parent) is opt-in. Deriving it from
  // maxHeight collapsed the body to 0 whenever the parent lacked a real height.
  // Default: natural height capped at maxHeight with an internal scrollbar.
  flexHeight: props.flexHeight === true,
  maxHeight: props.flexHeight === true ? undefined : props.maxHeight,
  scrollX: props.scrollX,
  size: props.size as 'small' | 'medium' | 'large',
  striped: true,
  class: 'tfo-dt',
  // Tree passthrough — only include keys the caller actually set so flat tables
  // keep NDataTable's defaults untouched.
  ...(props.childrenKey !== undefined ? { childrenKey: props.childrenKey } : {}),
  ...(props.indent !== undefined ? { indent: props.indent } : {}),
  ...(props.defaultExpandAll !== undefined ? { defaultExpandAll: props.defaultExpandAll } : {}),
  ...(props.expandedRowKeys !== undefined ? { expandedRowKeys: props.expandedRowKeys } : {}),
  ...(props.cascade !== undefined ? { cascade: props.cascade } : {}),
  // Row-selection passthrough — controlled checked-row-keys with v-model support.
  ...(props.checkedRowKeys !== undefined
    ? {
        checkedRowKeys: props.checkedRowKeys,
        'onUpdate:checkedRowKeys': (keys: Array<string | number>) =>
          emit('update:checked-row-keys', keys),
      }
    : {}),
}))

// Whether to render the section wrapper (only when title/icon provided)
const hasSectionHeader = computed(() => !!props.title || !!props.icon || !!props.subtitle)

// ── View modes (Table / Grid / List) ──
// Grid & List are opt-in: they render only when the caller provides a
// #grid-item / #list-item slot (each receives { row, index }). The view toggle
// appears when at least one alternate view is available.
const slots = useSlots()
const hasGridView = computed(() => !!slots['grid-item'])
const hasListView = computed(() => !!slots['list-item'])
const showViewToggle = computed(() => hasGridView.value || hasListView.value)
const viewMode = ref<'table' | 'grid' | 'list'>('table')

// Grid/List modes render cards directly, so they need manual pagination
// (NDataTable owns pagination in table mode). In remote mode the parent already
// pages the data.
const pagedData = computed(() => {
  if (props.remote) return props.data
  if (props.paginated === false) return effectiveData.value
  const p = currentPage.value
  const ps = currentPageSize.value
  return effectiveData.value.slice((p - 1) * ps, p * ps)
})
const totalPageCount = computed(() =>
  Math.max(1, Math.ceil((props.remote ? (props.itemCount ?? props.data.length) : effectiveData.value.length) / currentPageSize.value)),
)
function onManualPage(p: number) {
  if (props.remote) emit('update:page', p)
  else currentPage.value = p
}

const showToolbar = computed(() => props.searchable || showViewToggle.value)
const hasCustomEmpty = computed(() => !!props.emptyTitle || !!props.emptyDescription || !!props.emptyIcon)
const totalRows = computed(() => (props.searchable ? effectiveData.value.length : props.data.length))
</script>

<template>
  <section class="tfo-datatable" :class="{ 'has-section': hasSectionHeader }">
    <!-- 1. Section header (title + icon + count badge + inline search + actions + export) -->
    <header
      v-if="hasSectionHeader || showToolbar"
      class="tfo-datatable__head"
      :class="{ 'tfo-datatable__head--search': showToolbar }"
    >
      <div class="tfo-datatable__head-lead">
        <TfoIcon v-if="icon" :icon="icon" :size="18" class="tfo-datatable__head-icon" />
        <div v-if="title || subtitle" class="tfo-datatable__head-titles">
          <span v-if="title" class="tfo-datatable__head-title">{{ title }}</span>
          <span v-if="subtitle" class="tfo-datatable__head-subtitle">{{ subtitle }}</span>
        </div>
      </div>
      <TfoCountBadge
        v-if="showCount"
        :count="totalRows"
        :label="countLabel"
        :seed="title || countLabel"
      />
      <div v-if="showToolbar" class="tfo-dt-search">
        <NInput
          v-model:value="searchQuery"
          :placeholder="searchPlaceholder || 'Search...'"
          clearable
          size="small"
        >
          <template #prefix><TfoIcon icon="carbon:search" :size="14" /></template>
        </NInput>
      </div>
      <div
        v-if="showViewToggle"
        class="tfo-dt-view-toggle"
        role="group"
        aria-label="View mode"
      >
        <button
          type="button"
          class="tfo-dt-view-btn"
          :class="{ 'is-active': viewMode === 'table' }"
          title="Table view"
          @click="viewMode = 'table'"
        >
          <TfoIcon icon="carbon:table-split" :size="15" />
        </button>
        <button
          v-if="hasGridView"
          type="button"
          class="tfo-dt-view-btn"
          :class="{ 'is-active': viewMode === 'grid' }"
          title="Grid view"
          @click="viewMode = 'grid'"
        >
          <TfoIcon icon="carbon:grid" :size="15" />
        </button>
        <button
          v-if="hasListView"
          type="button"
          class="tfo-dt-view-btn"
          :class="{ 'is-active': viewMode === 'list' }"
          title="List view"
          @click="viewMode = 'list'"
        >
          <TfoIcon icon="carbon:list" :size="15" />
        </button>
      </div>
      <div v-if="exportable || $slots.actions" class="tfo-datatable__head-actions">
        <slot name="actions" />
        <div v-if="exportable" class="tfo-dt-export">
          <button
            type="button"
            class="tfo-dt-export__btn"
            title="Export CSV"
            aria-label="Export CSV"
            @click="handleExport('csv')"
          >
            <TfoIcon icon="carbon:download" :size="14" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            class="tfo-dt-export__btn"
            title="Export JSON"
            aria-label="Export JSON"
            @click="handleExport('json')"
          >
            <TfoIcon icon="carbon:code" :size="14" />
            <span>JSON</span>
          </button>
        </div>
      </div>
    </header>

    <!-- 2. Section content — Table (default) / Grid / List views -->
    <div class="tfo-datatable__body">
      <NDataTable
        v-if="viewMode === 'table'"
        v-bind="tableProps"
        @update:sorter="(s: unknown) => emit('update:sorter', s)"
      >
        <template v-if="hasCustomEmpty" #empty>
          <TfoEmptyState
            :icon="emptyIcon || 'data-base'"
            :title="emptyTitle || 'No data'"
            :body="emptyDescription"
          />
        </template>
      </NDataTable>

      <template v-else>
        <TfoEmptyState
          v-if="pagedData.length === 0"
          :icon="emptyIcon || 'data-base'"
          :title="emptyTitle || 'No data'"
          :body="emptyDescription"
        />
        <div
          v-else-if="viewMode === 'grid'"
          class="tfo-dt-grid"
        >
          <template
            v-for="(row, i) in pagedData"
            :key="rowKey(row)"
          >
            <slot name="grid-item" :row="row" :index="i" />
          </template>
        </div>
        <div
          v-else
          class="tfo-dt-list"
        >
          <template
            v-for="(row, i) in pagedData"
            :key="rowKey(row)"
          >
            <slot name="list-item" :row="row" :index="i" />
          </template>
        </div>
        <div
          v-if="pagedData.length > 0"
          class="tfo-dt-manual-pagination"
        >
          <NPagination
            :page="remote ? (page ?? currentPage) : currentPage"
            :page-count="totalPageCount"
            @update:page="onManualPage"
          />
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped src="@/platform/styles/components/_tfo-datatable.scss"></style>

<!-- In-header search + compact export buttons (overrides/additions to the
     external SCSS; intentionally kept here so this SFC is self-contained
     for the layout changes introduced when search moved into the header). -->
<style scoped lang="scss">
// When search is in the header, drop the title's `margin-right: auto`
// (declared in the external SCSS) so the search input becomes the flex
// element that consumes free space and pushes actions to the right edge.
.tfo-datatable__head--search .tfo-datatable__head-title {
  margin-right: 0;
}

// Client-side search input — sits between the count badge and the actions.
.tfo-dt-search {
  flex: 1 1 auto;
  min-width: 160px;
  max-width: 320px;
  display: flex;
  align-items: center;

  :deep(.n-input) {
    width: 100%;
  }
}

// Labeled export buttons (CSV / JSON) — icon + text, distinct icons, matching
// the TFO toolbar button treatment used across the platform.
.tfo-dt-export {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.tfo-dt-export__btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 10px;
  // Solid mid-slate border + a subtle drop shadow so the button reads as a
  // RAISED control on ANY section-header shade. A 1px alpha border alone was too
  // faint against the light header (#cbd5e1); the shadow guarantees a visible
  // edge regardless of the header/background colors.
  border: 1px solid #64748b;
  border-radius: var(--radius-sm);
  background: var(--bg-card);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.16);
  color: var(--text-secondary);
  font-size: 0.78rem;
  font-family: var(--font-body);
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color var(--tfo-t-fast),
    color var(--tfo-t-fast),
    border-color var(--tfo-t-fast);

  &:hover {
    background: var(--bg-tertiary);
    color: var(--text-primary);
    border-color: var(--border-hover);
  }

  &:focus-visible {
    outline: none;
    border-color: var(--primary);
    box-shadow: 0 0 0 2px rgba(20, 184, 166, 0.18);
  }
}

// Light theme: solid slate border on the button's white surface, visible
// against the light (#cbd5e1) header.
[data-tfo-theme='light'] .tfo-dt-export__btn {
  border-color: #94a3b8;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.1);
}
</style>
