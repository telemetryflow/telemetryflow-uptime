<script setup lang="ts">
/* TfoChartPanel — Composite chart panel: TfoChartToolbar + TfoChart + TfoChartZoomModal.
 * Includes a collapsible widget-properties panel (button 7) and full query-editor panel.
 */
import { ref, computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { NModal, NInput, NButton } from 'naive-ui'
import { useHoverSyncStore } from '@/platform/stores/hover-sync'
import { useTimeRangeStore } from '@/platform/stores/time-range'
import TfoChartToolbar from '@/platform/components/charts/TfoChartToolbar.vue'
import TfoChart from '@/platform/components/charts/TfoChart.vue'
import TfoChartZoomModal from '@/platform/components/charts/TfoChartZoomModal.vue'
import TfoAlertChannelsModal from '@/platform/components/charts/TfoAlertChannelsModal.vue'
import TfoAlertRuleModal from '@/platform/components/charts/TfoAlertRuleModal.vue'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'
import { useGraphAlertAnnotations } from '@/platform/components/charts/useGraphAlertAnnotations'
import type { ChartDisplayType } from '@/platform/components/charts/TfoChartTypeToggle.vue'
import type { QueryRow } from '@/platform/components/charts/TfoQueryEditor.vue'
import type { GraphDefaultQuery } from '@/constants/graphs/types'
import { getGraphById } from '@/constants/graph-registry'
import { exportToCSV, exportToXLS, sanitizeFilename, downloadFile } from '@/utils/export'
import type { XlsCell, XlsSheet } from '@/utils/export'
import { CHART_HEIGHT_FULL } from '@/constants/graph-styles'
import type { EChartsOption } from 'echarts'

interface Props {
  title: string
  icon?: string
  subtitle?: string
  option: EChartsOption
  height?: number | string
  unit?: string
  showTypeToggle?: boolean
  showQueryBar?: boolean
  /** Start with the TFQL query bar collapsed (K8S10001 standard default). */
  queryCollapsed?: boolean
  queries?: QueryRow[]
  loading?: boolean
  /** Widget metadata shown in the widget-properties panel */
  widgetId?: string
  signal?: string
  description?: string
  /** Extra Widget-Properties badges (label/value/variant), e.g. percentiles. */
  extraBadges?: Array<{ label: string; value: string; variant?: string }>
  /** Opt-in "open details" (↗ "Short Cut") toolbar action; emits `open-details`. */
  showOpenDetails?: boolean
  openDetailsLabel?: string
  /** Show the Export JSON / Export CSV items in the toolbar menu (default true). */
  showExport?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  icon: '',
  subtitle: '',
  height: CHART_HEIGHT_FULL,
  unit: '',
  showTypeToggle: true,
  showQueryBar: true,
  queryCollapsed: true,
  queries: () => [],
  loading: false,
  widgetId: '',
  signal: '',
  description: '',
  extraBadges: () => [],
  showOpenDetails: false,
  openDetailsLabel: 'Open details',
  showExport: true,
})

const emit = defineEmits<{
  (e: 'open-details'): void
}>()

const hoverSyncStore = useHoverSyncStore()
const { enabled: hoverSyncEnabled } = storeToRefs(hoverSyncStore)

const timeRangeStore = useTimeRangeStore()
const { range: shareRange, timezone: shareTz, fromTime: shareFrom, toTime: shareTo } =
  storeToRefs(timeRangeStore)

const chartType = defineModel<ChartDisplayType>('chartType', { default: 'line' })

// ── Chart data export (toolbar menu: Export JSON / Export CSV) ──────────────
// Pull the rendered series out of the ECharts `option` and download them. Points
// are normalized to [x, y]: time-axis charts use [tsMillis, value]; category
// charts fall back to the x-axis label (or index) for x.
interface ExportSeries {
  name: string
  points: Array<[number | string, number | null]>
}

function extractExportSeries(): ExportSeries[] {
  const opt = props.option as EChartsOption
  const rawSeries = Array.isArray(opt?.series)
    ? opt.series
    : opt?.series
      ? [opt.series]
      : []
  const xAxis = Array.isArray(opt?.xAxis) ? opt.xAxis[0] : opt?.xAxis
  const categories =
    xAxis && typeof xAxis === 'object' && 'data' in xAxis
      ? (xAxis.data as unknown[])
      : undefined

  const toNum = (v: unknown): number | null =>
    typeof v === 'number' ? v : v == null || v === '' ? null : Number(v)

  return rawSeries.map((s, si) => {
    const sObj = (s ?? {}) as { name?: unknown; data?: unknown }
    const name = sObj.name ? String(sObj.name) : `series_${si + 1}`
    const data = Array.isArray(sObj.data) ? sObj.data : []
    const points = data.map((pt, i): [number | string, number | null] => {
      if (Array.isArray(pt)) return [pt[0] as number | string, toNum(pt[1])]
      if (pt && typeof pt === 'object' && 'value' in pt) {
        const v = (pt as { value: unknown }).value
        if (Array.isArray(v)) return [v[0] as number | string, toNum(v[1])]
        const x = categories?.[i] != null ? String(categories[i]) : i
        return [x, toNum(v)]
      }
      const x = categories?.[i] != null ? String(categories[i]) : i
      return [x, toNum(pt)]
    })
    return { name, points }
  })
}

function exportBaseName(): string {
  const base = sanitizeFilename(props.title || 'chart')
  return props.widgetId ? `${base}-${props.widgetId}` : base
}

// Query metadata carried in the JSON export so the file describes the GRAPH
// (its TFQL/PromQL), not just its rendered points.
interface ExportQuery {
  dialect: string
  expression: string
  legend?: string
  legendFormat?: string
  label?: string
  datasource?: string
  enabled?: boolean
}

// Series Queries — the canonical TFQL/PromQL from the graph REGISTRY (by
// widget-id). This is the per-series expression set that defines each line.
function resolveSeriesQueries(): ExportQuery[] {
  const def = props.widgetId ? getGraphById(props.widgetId) : undefined
  return (def?.defaultQueries ?? []).map((q) => ({
    dialect: q.dialect,
    expression: q.expression,
    legend: q.legend || undefined,
    legendFormat: q.legendFormat || undefined,
  }))
}

// Queries — the live query-bar rows the panel was given; fall back to the
// registry Series Queries so the export ALWAYS carries the TFQL/PromQL even
// for a chart rendered without explicit :queries (mirrors alertQueries).
function resolveQueries(): ExportQuery[] {
  const live = (props.queries ?? [])
    .filter((q) => (q.query ?? '').trim().length > 0)
    .map((q): ExportQuery => ({
      label: q.label || undefined,
      dialect: q.dialect ?? 'tfql',
      expression: q.query,
      legend: q.legend || undefined,
      datasource: q.datasource || undefined,
      enabled: q.enabled,
    }))
  return live.length ? live : resolveSeriesQueries()
}

function onExportJson(): void {
  const series = extractExportSeries()
  const def = props.widgetId ? getGraphById(props.widgetId) : undefined
  const payload = {
    graphId: props.widgetId || undefined,
    title: props.title,
    module: def?.module || undefined,
    signal: props.signal || def?.signalType || undefined,
    unit: props.unit || def?.unit || undefined,
    dataSource: def?.dataSource || undefined,
    description: props.description || def?.description || undefined,
    exportedAt: new Date().toISOString(),
    // Series Queries + Queries (TFQL / PromQL) — the graph's query definition.
    seriesQueries: resolveSeriesQueries(),
    queries: resolveQueries(),
    series: series.map((s) => ({
      name: s.name,
      points: s.points.map(([t, v]) => ({ t, v })),
    })),
  }
  downloadFile(
    JSON.stringify(payload, null, 2),
    `${exportBaseName()}.json`,
    'application/json',
  )
}

function onExportCsv(): void {
  const series = extractExportSeries()
  // Wide format: one timestamp column + one column per series.
  const xKeys: (number | string)[] = []
  const seen = new Set<string>()
  for (const s of series) {
    for (const [x] of s.points) {
      const k = String(x)
      if (!seen.has(k)) {
        seen.add(k)
        xKeys.push(x)
      }
    }
  }
  const colTitle = (name: string) =>
    props.unit ? `${name} (${props.unit})` : name
  const rows = xKeys.map((x) => {
    const row: Record<string, unknown> = {
      timestamp: typeof x === 'number' ? new Date(x).toISOString() : x,
    }
    for (const s of series) {
      const found = s.points.find(([px]) => String(px) === String(x))
      row[s.name] = found ? (found[1] ?? '') : ''
    }
    return row
  })
  const columns = [
    { key: 'timestamp', title: 'Timestamp' },
    ...series.map((s) => ({ key: s.name, title: colTitle(s.name) })),
  ]
  exportToCSV(rows, `${exportBaseName()}.csv`, columns)
}

function onExportXls(): void {
  const series = extractExportSeries()
  // Sheet 1 (Data): wide format — Timestamp + one column per series. Timestamps
  // become real Date cells, values stay numeric.
  const xKeys: (number | string)[] = []
  const seen = new Set<string>()
  for (const s of series) {
    for (const [x] of s.points) {
      const k = String(x)
      if (!seen.has(k)) {
        seen.add(k)
        xKeys.push(x)
      }
    }
  }
  const header: XlsCell[] = [
    'Timestamp',
    ...series.map((s) => (props.unit ? `${s.name} (${props.unit})` : s.name)),
  ]
  const dataRows: XlsCell[][] = xKeys.map((x) => {
    const row: XlsCell[] = [typeof x === 'number' ? new Date(x) : x]
    for (const s of series) {
      const found = s.points.find(([px]) => String(px) === String(x))
      row.push(found ? found[1] : null)
    }
    return row
  })

  // Sheet 2 (Query): graph identity + the Series Queries / Queries (TFQL/PromQL),
  // mirroring the JSON export so the workbook describes the graph too.
  const def = props.widgetId ? getGraphById(props.widgetId) : undefined
  const metaRows: XlsCell[][] = [
    ['Field', 'Value'],
    ['Graph ID', props.widgetId || ''],
    ['Title', props.title],
    ['Module', def?.module || ''],
    ['Signal', props.signal || def?.signalType || ''],
    ['Unit', props.unit || def?.unit || ''],
    ['Data Source', def?.dataSource || ''],
    ['Description', props.description || def?.description || ''],
    ['Exported At', new Date()],
    [],
    ['Series Queries', 'Dialect', 'Expression', 'Legend'],
    ...resolveSeriesQueries().map((q): XlsCell[] => [
      '',
      q.dialect,
      q.expression,
      q.legendFormat || q.legend || '',
    ]),
    [],
    ['Queries', 'Dialect', 'Expression', 'Legend'],
    ...resolveQueries().map((q): XlsCell[] => [
      '',
      q.dialect,
      q.expression,
      q.legend || '',
    ]),
  ]

  const sheets: XlsSheet[] = [
    { name: 'Data', rows: [header, ...dataRows] },
    { name: 'Query', rows: metaRows },
  ]
  exportToXLS(sheets, `${exportBaseName()}.xls`)
}
const alertEnabled = ref(false)
const isShared = ref(false)
const queryEditorOpen = ref(!props.queryCollapsed)
const widgetPropsOpen = ref(false)
const showZoom = ref(false)

// Alert overlay: fetch alert instances scoped to this graph + active time range
// so the chart can draw alert markers with comprehensive metadata. Lazily gated
// on alertEnabled (the toolbar bell toggle) to avoid fetching for every chart.
const widgetIdRef = computed(() => props.widgetId)
const { alerts: chartAlerts } = useGraphAlertAnnotations(widgetIdRef, { enabled: alertEnabled })

// Auto-open the zoom popup when arriving via a shared link whose hash targets
// this widget (e.g. .../exemplars?range=15m...#EXP10005).
onMounted(() => {
  if (props.widgetId && window.location.hash === `#${props.widgetId}`) {
    showZoom.value = true
  }
})

// Share modal
const showShareModal = ref(false)
const shareCopied = ref(false)
const shareUrl = computed(() => {
  const anchor = props.widgetId ? `#${props.widgetId}` : ''
  // Include the active time range so the shared link reproduces the exact same
  // window: the preset (range), absolute from/to (ISO), and the timezone.
  const params = new URLSearchParams({
    range: shareRange.value,
    from: shareFrom.value.toISOString(),
    to: shareTo.value.toISOString(),
    tz: shareTz.value,
  })
  return `${window.location.origin}${window.location.pathname}?${params.toString()}${anchor}`
})
function toggleShare() {
  isShared.value = !isShared.value
  showShareModal.value = true
  shareCopied.value = false
}
async function copyShareUrl() {
  try {
    await navigator.clipboard.writeText(shareUrl.value)
    shareCopied.value = true
    setTimeout(() => { shareCopied.value = false }, 2000)
  } catch {
    // clipboard not available
  }
}

// Alert Channels modal — lazily mounted on first open so useGraphAlert (and its
// channel/rule fetch) only runs when the user actually engages alerts.
const showAlertModal = ref(false)
const alertModalMounted = ref(false)
function openAlertModal() {
  alertModalMounted.value = true
  showAlertModal.value = true
}

// Alert Rule vertical form — full create/edit (query + condition + threshold +
// severity + channels). Lazily mounted on first open so the rule/channel fetch
// does not run for every chart on a page.
const showAlertRuleModal = ref(false)
const alertRuleModalMounted = ref(false)
function openAlertRuleModal() {
  alertRuleModalMounted.value = true
  showAlertRuleModal.value = true
}
// Chart queries adapted to the alert rule's query shape. When creating an alert
// from a graph, the alert form MUST capture the graph's real series query. Prefer
// the live query-bar rows the panel was given; fall back to the graph REGISTRY's
// defaultQueries (by widget-id) so a chart rendered WITHOUT explicit :queries
// still captures its mandatory query — never opens the alert form with a blank
// Query tab. (Basic Info name/description come from :graph-title/:description.)
const alertQueries = computed<GraphDefaultQuery[]>(() => {
  const fromProps = props.queries
    .filter((q) => (q.query ?? '').trim().length > 0)
    .map((q) => ({
      dialect: (q.dialect ?? 'tfql') as GraphDefaultQuery['dialect'],
      expression: q.query,
    }))
  if (fromProps.length > 0) return fromProps
  const def = props.widgetId ? getGraphById(props.widgetId) : undefined
  return def?.defaultQueries ?? []
})

const zoomChartRef = ref<any>(null)

function onZoomLegendToggle(name: string) {
  zoomChartRef.value?.dispatchAction({ type: 'legendToggleSelect', name })
}

function onZoomLegendHover(name: string | null) {
  if (name) {
    zoomChartRef.value?.dispatchAction({ type: 'highlight', seriesName: name })
  } else {
    zoomChartRef.value?.dispatchAction({ type: 'downplay' })
  }
}

</script>

<template>
  <!-- Panel card: toolbar + chart body + optional panels -->
  <section class="tfo-card tfo-chart-panel">
    <TfoChartToolbar
      :title="title"
      :icon="icon"
      :subtitle="subtitle"
      :chart-type="chartType"
      :show-type-toggle="showTypeToggle"
      :alert-enabled="alertEnabled"
      :is-shared="isShared"
      :query-editor-open="queryEditorOpen"
      :show-properties="widgetPropsOpen"
      :hover-sync-enabled="hoverSyncEnabled"
      :show-open-details="showOpenDetails"
      :open-details-label="openDetailsLabel"
      :show-export="showExport"
      @open-details="emit('open-details')"
      @export-json="onExportJson"
      @export-csv="onExportCsv"
      @export-xls="onExportXls"
      @update:chart-type="chartType = $event"
      @toggle-alert="openAlertRuleModal"
      @toggle-notification="openAlertModal"
      @toggle-share="toggleShare"
      @toggle-hover-sync="hoverSyncStore.toggle()"
      @toggle-widget-props="widgetPropsOpen = !widgetPropsOpen"
      @toggle-query-editor="queryEditorOpen = !queryEditorOpen"
      @zoom-in="showZoom = true"
    />

    <!-- Chart canvas -->
    <div style="padding: 8px 8px 0">
      <TfoChart
        :option="option"
        :height="height"
        :unit="unit"
        :extra-badges="extraBadges"
        :loading="loading"
        :show-query-bar="showQueryBar"
        :queries="queries"
        :query-collapsed="!queryEditorOpen"
        :widget-props-collapsed="!widgetPropsOpen"
        :widget-id="widgetId"
        :signal="signal"
        :widget-type="chartType === 'bar' ? 'bar' : 'timeseries'"
        :chart-type="chartType"
        :description="description"
        :alerts="alertEnabled ? chartAlerts : []"
      />
    </div>
  </section>

  <!-- Zoom modal -->
  <TfoChartZoomModal
    v-model:show="showZoom"
    v-model:chart-type="chartType"
    :title="title"
    :subtitle="subtitle"
    :show-type-toggle="showTypeToggle"
    :option="option"
    :unit="unit"
    :alert-enabled="alertEnabled"
    :is-shared="isShared"
    :hover-sync-enabled="hoverSyncEnabled"
    :show-export="showExport"
    @legend-toggle="onZoomLegendToggle"
    @legend-hover="onZoomLegendHover"
    @toggle-alert="openAlertRuleModal"
    @toggle-notification="openAlertModal"
    @toggle-share="toggleShare"
    @toggle-hover-sync="hoverSyncStore.toggle()"
    @export-json="onExportJson"
    @export-csv="onExportCsv"
    @export-xls="onExportXls"
  >
    <template #default="{ showQueryEditor: modalQE, showWidgetProps: modalWP }">
      <TfoChart
        ref="zoomChartRef"
        :option="option"
        height="70vh"
        :unit="unit"
        :extra-badges="extraBadges"
        :loading="loading"
        :show-query-bar="showQueryBar"
        :queries="queries"
        :query-collapsed="!modalQE"
        :widget-props-collapsed="!modalWP"
        :widget-id="widgetId"
        :signal="signal"
        :widget-type="chartType === 'bar' ? 'bar' : 'timeseries'"
        :chart-type="chartType"
        :description="description"
        :alerts="alertEnabled ? chartAlerts : []"
      />
    </template>
  </TfoChartZoomModal>

  <!-- Alert Channels modal — mounted on first open, drives the toolbar dot -->
  <TfoAlertChannelsModal
    v-if="alertModalMounted"
    v-model:show="showAlertModal"
    :graph-id="widgetId"
    :graph-title="title"
    :queries="alertQueries"
    @update:enabled="alertEnabled = $event"
  />

  <!-- Alert Rule vertical form — full create/edit (query + threshold + condition) -->
  <TfoAlertRuleModal
    v-if="alertRuleModalMounted"
    v-model:show="showAlertRuleModal"
    :graph-id="widgetId"
    :graph-title="title"
    :queries="alertQueries"
    :description="description"
    @update:enabled="alertEnabled = $event"
  />

  <!-- Share public link modal -->
  <NModal
    v-model:show="showShareModal"
    preset="card"
    :title="`Share — ${title}`"
    style="max-width: 520px"
    :bordered="false"
    size="small"
    @after-leave="isShared = false"
  >
    <p style="margin: 0 0 12px; color: var(--n-text-color-3); font-size: 13px;">
      Copy the link below to share this chart panel publicly.
    </p>
    <div style="display: flex; gap: 8px; align-items: center;">
      <NInput
        :value="shareUrl"
        readonly
        size="small"
        style="flex: 1; font-size: 12px; font-family: monospace;"
        @click="(e: MouseEvent) => (e.target as HTMLInputElement).select()"
      />
      <NButton
        size="small"
        :type="shareCopied ? 'success' : 'primary'"
        @click="copyShareUrl"
      >
        <template #icon>
          <TfoIcon :icon="shareCopied ? 'carbon:checkmark' : 'carbon:copy'" />
        </template>
        {{ shareCopied ? 'Copied!' : 'Copy' }}
      </NButton>
    </div>
  </NModal>
</template>
