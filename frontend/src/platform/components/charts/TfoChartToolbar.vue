<script setup lang="ts">
/* TfoChartToolbar — GLOBAL chart toolbar. Three controls:
 *
 *   1. [≈ ∿ ▮▮]  Chart type toggle — TfoChartTypeToggle (segmented SVG control)
 *   2. [⚙]       Actions dropdown (gear) — NDropdown consolidating every former
 *                icon button, grouped by dashed separators:
 *                  · Alert (alarm-add)  · Configure Alert Channel (notification)
 *                  — Share Public (share→link)
 *                  — Synch Hover (crosshair) · Widget Properties (settings)
 *                    · Show Query (query-queue)
 *                  — Short Cut (arrow-up-right, opt-in `showOpenDetails`)
 *                  — Export JSON Graph (json) · Export CSV Graph (data-table)
 *                    · Export XLS Graph (document-export)
 *                The gear shows a dot when any toggle (alert/share/hover/query/
 *                props) is active, so state still reads at a glance when collapsed.
 *   3. [⌕]       Zoom in — standalone tfo-ct-btn (opens modal)
 *
 * Each menu item emits the SAME event the old icon button did (toggle-alert,
 * toggle-notification, toggle-share, toggle-hover-sync, toggle-widget-props,
 * toggle-query-editor, open-details) plus export-json / export-csv.
 */
import { computed } from 'vue'
import { NDropdown } from 'naive-ui'
import type { DropdownOption } from 'naive-ui'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'
import TfoChartTypeToggle, {
  type ChartDisplayType,
} from '@/platform/components/charts/TfoChartTypeToggle.vue'
import { buildChartActionMenu } from '@/platform/components/charts/useChartActionMenu'

interface Props {
  title: string
  icon?: string
  subtitle?: string
  showTypeToggle?: boolean
  showAlert?: boolean
  showNotification?: boolean
  showShare?: boolean
  showWidgetProps?: boolean
  showQueryEditor?: boolean
  showZoom?: boolean
  showHoverSync?: boolean
  /** Opt-in "open details" (↗) action — navigates to the chart's detail page. */
  showOpenDetails?: boolean
  openDetailsLabel?: string
  /** Show the Export JSON / Export CSV menu items (chart series export). */
  showExport?: boolean
  chartType?: ChartDisplayType
  alertEnabled?: boolean
  isShared?: boolean
  queryEditorOpen?: boolean
  showProperties?: boolean
  hoverSyncEnabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  icon: '',
  subtitle: '',
  showTypeToggle: true,
  showAlert: true,
  showNotification: true,
  showShare: true,
  showWidgetProps: true,
  showQueryEditor: true,
  showZoom: true,
  showHoverSync: true,
  showOpenDetails: false,
  openDetailsLabel: 'Open details',
  showExport: true,
  chartType: 'line',
  alertEnabled: false,
  isShared: false,
  queryEditorOpen: false,
  showProperties: false,
  hoverSyncEnabled: false,
})

const emit = defineEmits<{
  (e: 'update:chartType', value: ChartDisplayType): void
  (e: 'toggle-alert'): void
  (e: 'toggle-notification'): void
  (e: 'toggle-share'): void
  (e: 'toggle-hover-sync'): void
  (e: 'toggle-widget-props'): void
  (e: 'toggle-query-editor'): void
  (e: 'zoom-in'): void
  (e: 'open-details'): void
  (e: 'export-json'): void
  (e: 'export-csv'): void
  (e: 'export-xls'): void
}>()

// ── Consolidated actions dropdown (gear) ───────────────────────────────────
// All former toolbar icon buttons (alert / channels / share / hover-sync /
// widget-props / query) collapse into ONE gear dropdown, grouped by dashed
// separators. Chart-type toggle + Zoom stay as standalone controls.
// The option list is built by the shared `buildChartActionMenu` so the inline
// toolbar and the zoom popup render the SAME menu (no drift).
const menuOptions = computed<DropdownOption[]>(() =>
  buildChartActionMenu(
    {
      showAlert: props.showAlert,
      showNotification: props.showNotification,
      showShare: props.showShare,
      showHoverSync: props.showHoverSync,
      showWidgetProps: props.showWidgetProps,
      showQueryEditor: props.showQueryEditor,
      showOpenDetails: props.showOpenDetails,
      openDetailsLabel: props.openDetailsLabel,
      showExport: props.showExport,
    },
    {
      alertEnabled: props.alertEnabled,
      isShared: props.isShared,
      hoverSyncEnabled: props.hoverSyncEnabled,
      showProperties: props.showProperties,
      queryEditorOpen: props.queryEditorOpen,
    },
  ),
)

/** Any collapsed toggle is active → mark the gear so state reads at a glance. */
const hasActiveState = computed(
  () =>
    props.alertEnabled ||
    props.isShared ||
    props.hoverSyncEnabled ||
    props.queryEditorOpen ||
    props.showProperties,
)

function onMenuSelect(key: string | number): void {
  switch (String(key)) {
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
    case 'props':
      emit('toggle-widget-props')
      break
    case 'query':
      emit('toggle-query-editor')
      break
    case 'shortcut':
      emit('open-details')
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
</script>

<template>
  <div class="tfo-ct-toolbar">
    <!-- Left: icon + title + subtitle -->
    <div class="tfo-ct-toolbar__left">
      <TfoIcon v-if="props.icon" :icon="props.icon" :size="18" class="tfo-ct-toolbar__icon" />
      <div class="tfo-ct-toolbar__title-group">
        <span class="tfo-ct-toolbar__title" :title="props.title">{{ props.title }}</span>
        <span v-if="props.subtitle" class="tfo-ct-toolbar__subtitle">{{ props.subtitle }}</span>
      </div>
    </div>

    <!-- Right: chart-type toggle · actions dropdown (gear) · zoom -->
    <div class="tfo-ct-toolbar__actions">
      <!-- Chart type toggle (line / area / bar) -->
      <TfoChartTypeToggle
        v-if="showTypeToggle"
        :model-value="props.chartType"
        @update:model-value="emit('update:chartType', $event)"
      />

      <span v-if="showTypeToggle && menuOptions.length" class="tfo-ct-sep" />

      <!-- Consolidated actions dropdown (gear): alert / channels / share /
           hover-sync / widget-props / query / short-cut / export -->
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

      <span v-if="menuOptions.length && showZoom" class="tfo-ct-sep" />

      <!-- Zoom in (standalone) -->
      <n-tooltip v-if="showZoom">
        <template #trigger>
          <button
            class="tfo-ct-btn"
            aria-label="Zoom in"
            @click="emit('zoom-in')"
          >
            <TfoIcon icon="zoom-in" :size="15" />
          </button>
        </template>
        Zoom in
      </n-tooltip>
    </div>
  </div>
</template>
