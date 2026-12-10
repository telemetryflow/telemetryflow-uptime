<script setup lang="ts">
// TfoServicesDataTable — APM services overview card with search, view-mode toggle
// (table / grid / list), CSV/JSON export, and colour-coded latency columns.
//
// External styles: src/platform/styles/components/_tfo-services-datatable.scss
import { computed, h, ref } from 'vue'
import { useRouter } from 'vue-router'
import { NDataTable, type DataTableColumns, type PaginationProps } from 'naive-ui'
import TfoSelect from '@/platform/components/inputs/TfoSelect.vue'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'
import TfoBadge from '@/platform/components/badges/TfoBadge.vue'
import TfoCountBadge from '@/platform/components/badges/TfoCountBadge.vue'
import { TFO_PAGE_SIZES } from '@/platform/components/tables/tableConfig'
import TfoTableHeaderCell from '@/platform/components/tables/TfoTableHeaderCell.vue'

// ── Public interface ──────────────────────────────────────────────────────────

export interface ServiceRow {
  service:  string
  rps:      number
  p50:      number  // milliseconds
  p75:      number
  p90:      number
  p95:      number
  p99:      number
  avg:      number
  errorPct: number
  status:   'healthy' | 'degraded' | 'down' | 'unknown'
}

interface Props {
  title?:             string
  icon?:              string
  rows?:              ServiceRow[]
  loading?:           boolean
  searchPlaceholder?: string
  openApmRoute?:      string | Record<string, unknown>
}

const props = withDefaults(defineProps<Props>(), {
  title:             'Services Overview',
  icon:              'screen',
  rows:              () => [],
  loading:           false,
  searchPlaceholder: 'Search services...',
})

// ── Internal state ────────────────────────────────────────────────────────────

type ViewMode = 'table' | 'grid' | 'list'

const router          = useRouter()
const search          = ref('')
const viewMode        = ref<ViewMode>('table')
const currentPage     = ref(1)
const currentPageSize = ref(20)

const PAGE_SIZES = TFO_PAGE_SIZES

const LATENCY_KEYS: Array<{
  key: 'p50' | 'p75' | 'p90' | 'p95' | 'p99'
  label: string
  caption: string
}> = [
  { key: 'p50', label: 'p50', caption: 'Median latency' },
  { key: 'p75', label: 'p75', caption: '75th percentile' },
  { key: 'p90', label: 'p90', caption: '90th percentile' },
  { key: 'p95', label: 'p95', caption: '95th percentile' },
  { key: 'p99', label: 'p99', caption: '99th percentile' },
]

// ── Formatters ────────────────────────────────────────────────────────────────

function fmtMs(ms: number): string {
  if (!ms || ms <= 0) return '—'
  if (ms < 1)        return `${(ms * 1_000).toFixed(0)}µs`
  if (ms >= 1_000)   return `${(ms / 1_000).toFixed(2)}s`
  return `${ms.toFixed(ms < 10 ? 1 : 2)}ms`
}

function fmtRps(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (v >= 10_000)    return `${(v / 1_000).toFixed(1)}K`
  return v.toLocaleString()
}

function latencyClass(ms: number): string {
  if (!ms || ms < 200) return ''
  if (ms < 1_000)      return 'sdt-lc-warn'
  return 'sdt-lc-crit'
}

function errorClass(pct: number): string {
  if (pct < 0.5) return ''
  if (pct < 5)   return 'sdt-lc-warn'
  return 'sdt-lc-crit'
}

// ── Derived data ──────────────────────────────────────────────────────────────

const filteredRows = computed(() => {
  const q = search.value.trim().toLowerCase()
  return q ? props.rows.filter((r) => r.service.toLowerCase().includes(q)) : props.rows
})

const pagedRows = computed(() => {
  const s = (currentPage.value - 1) * currentPageSize.value
  return filteredRows.value.slice(s, s + currentPageSize.value)
})

const totalPages = computed(() =>
  Math.max(1, Math.ceil(filteredRows.value.length / currentPageSize.value)),
)

// ── Table columns ─────────────────────────────────────────────────────────────

const header = (label: string, caption: string, align: 'left' | 'center' | 'right' = 'left') =>
  () => h(TfoTableHeaderCell, { label, caption, align })

const COLS = computed<DataTableColumns<ServiceRow>>(() => [
  {
    key: 'service',
    title: header('Service', 'Instrumented service name'),
    sorter: 'default',
    minWidth: 200,
    render: (row) =>
      h('div', { class: 'sdt-service-cell', style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
        h(TfoIcon, { icon: 'screen', size: 13 }),
        h('span', { class: 'sdt-service-name' }, row.service),
      ]),
  },
  {
    key: 'rps',
    title: header('RPS', 'Requests per second', 'right'),
    align: 'right',
    sorter: 'default',
    minWidth: 96,
    render: (row) => h('span', { class: 'sdt-mono' }, fmtRps(row.rps)),
  },
  ...LATENCY_KEYS.map(({ key, label, caption }) => ({
    key,
    title: header(label, caption, 'right'),
    align: 'right' as const,
    sorter: 'default' as const,
    minWidth: 104,
    render: (row: ServiceRow) =>
      h('span', { class: `sdt-mono ${latencyClass(row[key])}` }, fmtMs(row[key])),
  })),
  {
    key: 'avg',
    title: header('avg', 'Average latency', 'right'),
    align: 'right',
    sorter: 'default',
    minWidth: 104,
    render: (row) =>
      h('span', { class: `sdt-mono ${latencyClass(row.avg)}` }, fmtMs(row.avg)),
  },
  {
    key: 'errorPct',
    title: header('Error %', 'Failed request ratio', 'right'),
    align: 'right',
    sorter: 'default',
    minWidth: 100,
    render: (row) =>
      h('span', { class: `sdt-mono ${errorClass(row.errorPct)}` }, `${row.errorPct.toFixed(2)}%`),
  },
  {
    key: 'status',
    title: header('Status', 'Health state', 'right'),
    align: 'right',
    minWidth: 110,
    render: (row) => h(TfoBadge, { status: row.status }, () => row.status),
  },
])

// ── Pagination ─────────────────────────────────────────────────────────────────

const pageSizeOptions = computed(() =>
  PAGE_SIZES.map((n) => ({ label: `${n} / page`, value: n })),
)

const renderPageSizeSelector = () =>
  h(TfoSelect, {
    size: 'small',
    value: currentPageSize.value,
    options: pageSizeOptions.value,
    'onUpdate:value': (v: number) => { currentPageSize.value = v; currentPage.value = 1 },
    style: 'width: 110px',
  })

const tablePagination = computed<PaginationProps>(() => ({
  page: currentPage.value,
  pageSize: currentPageSize.value,
  itemCount: filteredRows.value.length,
  prefix: ({ itemCount }: { itemCount?: number }) =>
    h(TfoCountBadge, { count: itemCount ?? 0, label: 'items', seed: `${props.title}-items` }),
  suffix: () => renderPageSizeSelector(),
  'onUpdate:page': (p: number) => { currentPage.value = p },
}))

// ── Export ─────────────────────────────────────────────────────────────────────

function exportCsv() {
  const header = 'Service,RPS,p50(ms),p75(ms),p90(ms),p95(ms),p99(ms),avg(ms),Error %,Status'
  const body = filteredRows.value
    .map((r) =>
      [r.service, r.rps, r.p50, r.p75, r.p90, r.p95, r.p99, r.avg, r.errorPct, r.status].join(','),
    )
    .join('\n')
  const url = URL.createObjectURL(new Blob([[header, body].join('\n')], { type: 'text/csv' }))
  Object.assign(document.createElement('a'), { href: url, download: 'services-overview.csv' }).click()
  URL.revokeObjectURL(url)
}

function exportJson() {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(filteredRows.value, null, 2)], { type: 'application/json' }),
  )
  Object.assign(document.createElement('a'), { href: url, download: 'services-overview.json' }).click()
  URL.revokeObjectURL(url)
}

function openApm() {
  if (!props.openApmRoute) return
  if (typeof props.openApmRoute === 'string') router.push({ name: props.openApmRoute })
  else router.push(props.openApmRoute as Parameters<typeof router.push>[0])
}
</script>

<template>
  <section class="tfo-sdt">
    <!-- ── Header ──────────────────────────────────────────────────────── -->
    <header class="tfo-sdt__head">
      <div class="tfo-sdt__title-group">
        <TfoIcon :icon="icon" :size="16" class="tfo-sdt__title-icon" />
        <span class="tfo-sdt__title">{{ title }}</span>
        <TfoCountBadge :count="filteredRows.length" label="services" :seed="title" />
      </div>

      <div class="tfo-sdt__toolbar">
        <!-- Search -->
        <div class="tfo-sdt__search-wrap">
          <TfoIcon icon="search" :size="13" class="tfo-sdt__search-ico" />
          <input
            v-model="search"
            class="tfo-sdt__search-input"
            type="search"
            :placeholder="searchPlaceholder"
            autocomplete="off"
            @input="currentPage = 1"
          />
        </div>

        <!-- View toggle -->
        <div class="tfo-sdt__view-toggle" role="group" aria-label="View mode">
          <button
            :class="['tfo-sdt__view-btn', { 'is-active': viewMode === 'table' }]"
            title="Table view"
            @click="viewMode = 'table'"
          >
            <TfoIcon icon="table-view" :size="15" />
          </button>
          <button
            :class="['tfo-sdt__view-btn', { 'is-active': viewMode === 'grid' }]"
            title="Grid view"
            @click="viewMode = 'grid'"
          >
            <TfoIcon icon="grid" :size="15" />
          </button>
          <button
            :class="['tfo-sdt__view-btn', { 'is-active': viewMode === 'list' }]"
            title="List view"
            @click="viewMode = 'list'"
          >
            <TfoIcon icon="list" :size="15" />
          </button>
        </div>

        <div class="tfo-sdt__sep" />

        <!-- Export -->
        <button class="tfo-sdt__export-btn" title="Export CSV" @click="exportCsv">
          <TfoIcon icon="download" :size="13" />
          <span>CSV</span>
        </button>
        <button class="tfo-sdt__export-btn" title="Export JSON" @click="exportJson">
          <TfoIcon icon="document" :size="13" />
          <span>JSON</span>
        </button>

        <!-- Open APM -->
        <button v-if="openApmRoute" class="tfo-sdt__apm-link" @click="openApm">
          Open APM
          <TfoIcon icon="arrow-right" :size="13" />
        </button>
      </div>
    </header>

    <!-- ── Body ────────────────────────────────────────────────────────── -->
    <div class="tfo-sdt__body">
      <!-- ── Table view ── -->
      <NDataTable
        v-if="viewMode === 'table'"
        :columns="COLS"
        :data="filteredRows"
        :row-key="(row: ServiceRow) => row.service"
        :pagination="tablePagination"
        :loading="loading"
        :bordered="false"
        :single-line="false"
        size="small"
        :striped="true"
        :scroll-x="1140"
        class="tfo-sdt-table"
      />

      <!-- ── Grid view ── -->
      <div v-else-if="viewMode === 'grid'" class="tfo-sdt__grid">
        <div v-for="row in pagedRows" :key="row.service" class="sdt-grid-card">
          <div class="sdt-grid-card__head">
            <div class="sdt-grid-card__name">
              <TfoIcon icon="screen" :size="14" />
              <span>{{ row.service }}</span>
            </div>
            <TfoBadge :status="row.status">{{ row.status }}</TfoBadge>
          </div>
          <div class="sdt-grid-card__row">
            <div class="sdt-grid-card__metric">
              <span class="sdt-label">RPS</span>
              <span class="sdt-mono sdt-val">{{ fmtRps(row.rps) }}</span>
            </div>
            <div class="sdt-grid-card__metric">
              <span class="sdt-label">Avg</span>
              <span :class="`sdt-mono sdt-val ${latencyClass(row.avg)}`">{{ fmtMs(row.avg) }}</span>
            </div>
            <div class="sdt-grid-card__metric">
              <span class="sdt-label">Err %</span>
              <span :class="`sdt-mono sdt-val ${errorClass(row.errorPct)}`">{{ row.errorPct.toFixed(2) }}%</span>
            </div>
          </div>
          <div class="sdt-grid-card__latencies">
            <div v-for="kv in LATENCY_KEYS" :key="kv.key" class="sdt-grid-card__lat-item">
              <span class="sdt-label">{{ kv.label }}</span>
              <span :class="`sdt-mono ${latencyClass(row[kv.key])}`">{{ fmtMs(row[kv.key]) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- ── List view ── -->
      <div v-else class="tfo-sdt__list">
        <div v-for="row in pagedRows" :key="row.service" class="sdt-list-row">
          <div class="sdt-list-row__service">
            <TfoIcon icon="screen" :size="13" />
            <span class="sdt-service-name">{{ row.service }}</span>
          </div>
          <span class="sdt-mono sdt-list-row__metric">{{ fmtRps(row.rps) }} RPS</span>
          <span :class="`sdt-mono sdt-list-row__metric ${latencyClass(row.avg)}`">{{ fmtMs(row.avg) }} avg</span>
          <span :class="`sdt-mono sdt-list-row__metric ${errorClass(row.errorPct)}`">
            {{ row.errorPct.toFixed(2) }}% err
          </span>
          <TfoBadge :status="row.status">{{ row.status }}</TfoBadge>
        </div>
      </div>

      <!-- Empty state -->
      <div v-if="!loading && filteredRows.length === 0" class="tfo-sdt__empty">
        <TfoIcon icon="data-error" :size="36" class="tfo-sdt__empty-icon" />
        <p class="tfo-sdt__empty-text">
          {{ search ? 'No services match your search' : 'No services found' }}
        </p>
      </div>
    </div>

    <!-- ── Footer — grid / list pagination only ────────────────────────── -->
    <footer v-if="viewMode !== 'table' && filteredRows.length > 0" class="tfo-sdt__foot">
      <TfoCountBadge :count="filteredRows.length" label="items" :seed="`${title}-foot`" />
      <div class="tfo-sdt__pagination">
        <button class="tfo-sdt__page-btn" :disabled="currentPage <= 1" @click="currentPage--">
          <TfoIcon icon="arrow-left" :size="13" />
        </button>
        <span class="tfo-sdt__page-cur">{{ currentPage }}</span>
        <button
          class="tfo-sdt__page-btn"
          :disabled="currentPage >= totalPages"
          @click="currentPage++"
        >
          <TfoIcon icon="arrow-right" :size="13" />
        </button>
        <TfoSelect
          size="small"
          :value="currentPageSize"
          :options="pageSizeOptions"
          style="width: 110px"
          @update:value="(v: number) => { currentPageSize = v; currentPage = 1 }"
        />
      </div>
    </footer>
  </section>
</template>

<style scoped src="@/platform/styles/components/_tfo-services-datatable.scss"></style>
