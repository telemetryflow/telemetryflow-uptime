<script setup lang="ts">
/* TfoChartZoomModal — full-screen modal matching v1.x design exactly.
 *
 * Features:
 *   - Chart canvas (left) + legend-panel (right, 280px)
 *   - legend-panel: single-series | multi-series layout
 *   - visible-points-row: "16 / 16 points"
 *   - zoom timeframe badge at bottom-right of canvas
 *   - Per-series MIN/MAX/AVG/LAST stats with bordered grid
 */
import { computed, reactive, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { NDropdown } from 'naive-ui'
import type { DropdownOption } from 'naive-ui'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'
import TfoChartTypeToggle, {
  type ChartDisplayType,
} from '@/platform/components/charts/TfoChartTypeToggle.vue'
import TfoChartLegendPanel, {
  type LegendSeriesStat,
  type LegendPieSlice,
} from '@/platform/components/charts/TfoChartLegendPanel.vue'
import { buildChartActionMenu } from '@/platform/components/charts/useChartActionMenu'
import { useTimeRangeStore } from '@/platform/stores/time-range'
import type { EChartsOption } from 'echarts'

interface Props {
  show: boolean
  title: string
  /** Caption under the title (mirrors the panel's toolbar subtitle). */
  subtitle?: string
  height?: string
  chartType?: ChartDisplayType
  option?: EChartsOption
  unit?: string
  showTypeToggle?: boolean
  // ── Chart actions gear (parity with TfoChartToolbar) ──────────────────────
  showAlert?: boolean
  showNotification?: boolean
  showShare?: boolean
  showHoverSync?: boolean
  showWidgetProps?: boolean
  showQueryEditor?: boolean
  showExport?: boolean
  /** Live toggle state → drives the "ON" chips in the gear menu. */
  alertEnabled?: boolean
  isShared?: boolean
  hoverSyncEnabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  subtitle: '',
  height: '80vh',
  chartType: 'line',
  unit: '',
  showTypeToggle: true,
  showAlert: true,
  showNotification: true,
  showShare: true,
  showHoverSync: true,
  showWidgetProps: true,
  showQueryEditor: true,
  showExport: true,
  alertEnabled: false,
  isShared: false,
  hoverSyncEnabled: false,
})

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'update:chartType', value: ChartDisplayType): void
  (e: 'legend-toggle', name: string): void
  (e: 'legend-hover', name: string | null): void
  (e: 'toggle-alert'): void
  (e: 'toggle-notification'): void
  (e: 'toggle-share'): void
  (e: 'toggle-hover-sync'): void
  (e: 'export-json'): void
  (e: 'export-csv'): void
  (e: 'export-xls'): void
}>()

const timeRangeStore = useTimeRangeStore()
const { range } = storeToRefs(timeRangeStore)

const visible = computed({
  get: () => props.show,
  set: (value: boolean) => emit('update:show', value),
})

type SeriesStat = LegendSeriesStat

function calcStats(data: Array<number | number[]>): { min: number; max: number; avg: number; last: number } {
  const vals = data.map((d) => (Array.isArray(d) ? d[d.length - 1] : d)).filter((v): v is number => typeof v === 'number')
  if (vals.length === 0) return { min: 0, max: 0, avg: 0, last: 0 }
  return {
    min: Math.min(...vals),
    max: Math.max(...vals),
    avg: vals.reduce((s, v) => s + v, 0) / vals.length,
    last: vals[vals.length - 1] ?? 0,
  }
}

const hiddenSeries = reactive(new Set<string>())
const highlightedSeries = ref<string | null>(null)
const modalShowWidgetProps = ref(false)
const modalShowQueryEditor = ref(false)

// ── Chart actions gear — same menu as TfoChartToolbar (shared builder) ──────
// Widget Properties + Show Query toggle the modal's own body panels; the rest
// (alert / channels / share / hover-sync / export) re-emit up to TfoChartPanel,
// which owns those handlers exactly as it does for the inline toolbar.
const menuOptions = computed<DropdownOption[]>(() =>
  buildChartActionMenu(
    {
      showAlert: props.showAlert,
      showNotification: props.showNotification,
      showShare: props.showShare,
      showHoverSync: props.showHoverSync,
      showWidgetProps: props.showWidgetProps,
      showQueryEditor: props.showQueryEditor,
      showExport: props.showExport,
    },
    {
      alertEnabled: props.alertEnabled,
      isShared: props.isShared,
      hoverSyncEnabled: props.hoverSyncEnabled,
      showProperties: modalShowWidgetProps.value,
      queryEditorOpen: modalShowQueryEditor.value,
    },
  ),
)

const hasActiveState = computed(
  () =>
    props.alertEnabled ||
    props.isShared ||
    props.hoverSyncEnabled ||
    modalShowWidgetProps.value ||
    modalShowQueryEditor.value,
)

function onMenuSelect(key: string | number): void {
  switch (String(key)) {
    case 'props':
      modalShowWidgetProps.value = !modalShowWidgetProps.value
      break
    case 'query':
      modalShowQueryEditor.value = !modalShowQueryEditor.value
      break
    case 'alert':
      emit('toggle-alert')
      break
    case 'channels':
      emit('toggle-notification')
      break
    case 'share':
      emit('toggle-share')
      break
    case 'hover':
      emit('toggle-hover-sync')
      break
    case 'export-json':
      emit('export-json')
      break
    case 'export-csv':
      emit('export-csv')
      break
    case 'export-xls':
      emit('export-xls')
      break
  }
}

const seriesStats = computed<SeriesStat[]>(() => {
  if (!props.option?.series) return []
  const colors = (props.option.color as string[]) || [
    '#3b82f6', '#22c55e', '#f59e0b', '#ef4434',
    '#8b5cf6', '#06b6d4', '#f97316', '#ec4899',
  ]
  return (props.option.series as Array<{
    name?: string
    data?: Array<number | number[]>
    itemStyle?: { color?: string }
  }>).map((s, i) => {
    const data = s.data || []
    const stats = calcStats(data)
    const name = s.name || `Series ${i + 1}`
    return {
      name,
      color: s.itemStyle?.color || (colors[i % colors.length] as string) || '#3b82f6',
      visible: !hiddenSeries.has(name),
      pointCount: data.length,
      ...stats,
    }
  })
})

const totalPoints = computed(() => {
  if (seriesStats.value.length === 0) return 0
  return Math.max(...seriesStats.value.map((s) => s.pointCount))
})

// ── Pie / donut detection ──────────────────────────────────────────────────
const isPie = computed(() => {
  if (!props.option?.series) return false
  const first = Array.isArray(props.option.series)
    ? props.option.series[0]
    : props.option.series
  return (first as any)?.type === 'pie'
})

type PieSlice = LegendPieSlice

const pieSlices = computed<PieSlice[]>(() => {
  if (!isPie.value || !props.option?.series) return []
  const first = (props.option.series as any[])[0]
  const rawData: Array<{ name: string; value: number; itemStyle?: { color?: string } }> = first?.data || []
  const total = rawData.reduce((s, d) => s + (d.value ?? 0), 0)
  return rawData.map((d) => ({
    name: d.name ?? '',
    value: d.value ?? 0,
    color: d.itemStyle?.color ?? '#64748b',
    pct: total > 0 ? Math.round((d.value / total) * 10000) / 100 : 0,
  })).sort((a, b) => b.value - a.value)
})

const pieTotalValue = computed(() => pieSlices.value.reduce((s, d) => s + d.value, 0))

function onLegendToggle(name: string) {
  if (hiddenSeries.has(name)) hiddenSeries.delete(name)
  else hiddenSeries.add(name)
  emit('legend-toggle', name)
}

function onSeriesHover(name: string) {
  highlightedSeries.value = name
  emit('legend-hover', name)
}

function onSeriesLeave() {
  highlightedSeries.value = null
  emit('legend-hover', null)
}

function onTypeChange(value: ChartDisplayType) {
  emit('update:chartType', value)
}

function close() {
  visible.value = false
}
</script>

<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    class="tfo-ct-modal"
    :style="{ width: '95vw', maxWidth: '1800px' }"
    :bordered="false"
    :closable="false"
    size="huge"
    :auto-focus="false"
  >
    <!-- Header -->
    <template #header>
      <div class="tfo-ct-modal-header">
        <div class="tfo-ct-modal-title-section">
          <TfoIcon icon="chart-line" :size="20" class="tfo-ct-modal-title-icon" />
          <span class="tfo-ct-modal-title">{{ title }}</span>
          <span v-if="subtitle" class="tfo-ct-modal-subtitle">{{ subtitle }}</span>
          <span class="tfo-ct-time-badge">
            <TfoIcon icon="time" :size="12" />
            {{ range }}
          </span>
        </div>
        <div class="tfo-ct-modal-actions">
          <TfoChartTypeToggle v-if="props.showTypeToggle" :model-value="props.chartType" @update:model-value="onTypeChange" />
          <div v-if="props.showTypeToggle && menuOptions.length" class="tfo-ct-modal-action-sep" />

          <!-- Consolidated actions gear — SAME menu as the inline toolbar:
               Alert · Configure Alert Channel — Share Public — Synch Hover ·
               Widget Properties · Show Query — Export JSON/CSV/XLS. -->
          <NDropdown
            v-if="menuOptions.length"
            trigger="click"
            placement="bottom-end"
            class="tfo-ct-menu-dropdown"
            :options="menuOptions"
            @select="onMenuSelect"
          >
            <button
              class="tfo-ct-btn"
              :class="{ 'is-active': hasActiveState }"
              type="button"
              title="Chart options"
              aria-label="Chart options"
              @click.stop
            >
              <TfoIcon icon="carbon:settings" :size="15" />
              <span v-if="hasActiveState" class="tfo-ct-dot tfo-ct-dot--sync" />
            </button>
          </NDropdown>

          <div class="tfo-ct-modal-action-sep" />
          <button class="tfo-ct-modal-close" aria-label="Close" @click="close">
            <TfoIcon icon="close" :size="20" />
          </button>
        </div>
      </div>
    </template>

    <!-- Body: chart (left) + legend panel (right) -->
    <div class="tfo-ct-zoom-content">
      <!-- Chart canvas (TfoChart has its own time badge) -->
      <div class="tfo-ct-zoom-chart">
        <slot :show-query-editor="modalShowQueryEditor" :show-widget-props="modalShowWidgetProps" />
      </div>

      <!-- Legend panel — right sidebar (reusable TFO component) -->
      <TfoChartLegendPanel
        :series="seriesStats"
        :pie-slices="pieSlices"
        :is-pie="isPie"
        :unit="props.unit"
        :highlighted="highlightedSeries"
        :total-points="totalPoints"
        :pie-total-value="pieTotalValue"
        @toggle="onLegendToggle"
        @hover="onSeriesHover"
        @leave="onSeriesLeave"
      />
    </div>

    <!-- Footer -->
    <template #footer>
      <div class="tfo-ct-modal-footer">
        <span class="tfo-ct-modal-footer__hint">
          <TfoIcon icon="chart-bar" :size="12" />
          Drag slider or scroll to zoom
        </span>
        <span class="tfo-ct-modal-footer__hint">
          <TfoIcon icon="dot-mark" :size="12" />
          Click series to toggle visibility
        </span>
      </div>
    </template>
  </n-modal>
</template>
