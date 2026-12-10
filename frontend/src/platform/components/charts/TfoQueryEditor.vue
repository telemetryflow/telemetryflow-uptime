<script setup lang="ts">
/* TfoQueryEditor v2 — 3-section panel: Series Queries + Widget Properties + Queries
 *
 * Section 1: Series Queries  — collapsed by default, shows series name + query expr
 * Section 2: Widget Properties — expanded by default, shows ID/signal/type/unit badges
 * Section 3: Queries — controlled by `collapsed` prop, full query editor per row
 */
import { computed, ref, watch } from 'vue'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'

export interface QueryRow {
  label: string
  color: string
  query: string
  enabled: boolean
  loading?: boolean
  datasource?: string
  dialect?: 'tfql' | 'promql' | 'template'
  legend?: string
  legendTemplate?: string
}

interface WpBadge {
  label: string
  value: string
  /** wp-badge color variant (e.g. 'p50','p95','p99','avg') → `.badge-<variant>`. */
  variant?: string
}

interface Props {
  rows: QueryRow[]
  widgetId?: string
  signal?: string
  widgetType?: string
  unit?: string
  description?: string
  collapsed?: boolean
  widgetPropsCollapsed?: boolean
  loading?: boolean
  /** Extra Widget-Properties badges appended after ID/SIGNAL/TYPE/UNIT. */
  extraBadges?: WpBadge[]
}

const props = withDefaults(defineProps<Props>(), {
  widgetId: '',
  signal: '',
  widgetType: 'timeseries',
  unit: '',
  description: '',
  collapsed: true,
  widgetPropsCollapsed: false,
  extraBadges: () => [],
  loading: false,
})

const emit = defineEmits<{
  (e: 'update:collapsed', value: boolean): void
  (e: 'toggle-query', index: number): void
  (e: 'run-query', index: number): void
  (e: 'run-all'): void
  (e: 'add-query'): void
  (e: 'remove-query', index: number): void
  (e: 'duplicate-query', index: number): void
  (e: 'update-query', index: number, value: string): void
  (e: 'update-dialect', index: number, value: 'tfql' | 'promql' | 'template'): void
  (e: 'update-legend', index: number, value: string): void
  (e: 'update-datasource', index: number, value: string): void
}>()

const DATASOURCES = ['Trace', 'Metric', 'Log', 'Profile']
const DIALECTS = [
  { value: 'tfql' as const, label: 'TFQL' },
  { value: 'promql' as const, label: 'PromQL' },
  { value: 'template' as const, label: 'Templates' },
]

const seriesCollapsed = ref(true)
const propsCollapsed = ref(props.widgetPropsCollapsed)
const queriesCollapsed = ref(props.collapsed)

watch(() => props.collapsed, (v) => { queriesCollapsed.value = v })
watch(() => props.widgetPropsCollapsed, (v) => { propsCollapsed.value = v })

const hasWidgetMeta = computed(() =>
  !!(props.widgetId || props.signal || props.widgetType || props.unit || props.description)
)
const enabledCount = computed(() => props.rows.filter((r) => r.enabled).length)

async function copyToClipboard(text: string) {
  try { await navigator.clipboard.writeText(text) } catch { /* silent */ }
}
</script>

<template>
  <div class="query-editor-panel">

    <!-- SECTION 1: Series Queries -->
    <div class="sq-section-bar" @click="seriesCollapsed = !seriesCollapsed">
      <TfoIcon :icon="seriesCollapsed ? 'chevron-right' : 'chevron-down'" :size="14" class="sq-chevron" />
      <TfoIcon icon="layer" :size="14" class="sq-section-icon" />
      <span class="sq-section-label">Series Queries ({{ enabledCount }}/{{ rows.length }})</span>
    </div>
    <transition name="tfo-qe-slide">
      <div v-show="!seriesCollapsed" class="sq-list">
        <div
          v-for="(row, i) in rows"
          :key="row.label + i"
          class="sq-row"
          :class="{ 'is-disabled': !row.enabled }"
        >
          <button
            class="sq-color-chip"
            :style="{ background: row.color, opacity: row.enabled ? 1 : 0.4 }"
            @click.stop="emit('toggle-query', i)"
          />
          <span class="sq-series-name">{{ row.legend || row.label }}</span>
          <code class="sq-expr">{{ row.query }}</code>
        </div>
      </div>
    </transition>

    <!-- SECTION 2: Widget Properties -->
    <div v-if="hasWidgetMeta" class="wp-section">
      <div class="wp-header" @click="propsCollapsed = !propsCollapsed">
        <TfoIcon :icon="propsCollapsed ? 'chevron-right' : 'chevron-down'" :size="14" />
        <TfoIcon icon="settings" :size="14" class="wp-icon" />
        <span class="wp-title">Widget Properties</span>
      </div>
      <transition name="tfo-qe-slide">
        <div v-show="!propsCollapsed" class="wp-body">
          <div class="wp-badges">
            <span v-if="widgetId" class="wp-badge badge-id">
              <span class="wp-badge-lbl">ID</span>
              <span class="wp-badge-val">{{ widgetId }}</span>
            </span>
            <span v-if="signal" class="wp-badge badge-signal">
              <span class="wp-badge-lbl">SIGNAL</span>
              <span class="wp-badge-val">{{ signal }}</span>
            </span>
            <span v-if="widgetType" class="wp-badge badge-type">
              <span class="wp-badge-lbl">TYPE</span>
              <span class="wp-badge-val">{{ widgetType }}</span>
            </span>
            <span v-if="unit" class="wp-badge badge-unit">
              <span class="wp-badge-lbl">UNIT</span>
              <span class="wp-badge-val">{{ unit }}</span>
            </span>
          </div>
          <!-- Extra badges (e.g. percentiles) on their own row below the
               standard ID/SIGNAL/TYPE/UNIT badges. -->
          <div v-if="extraBadges.length" class="wp-badges">
            <span
              v-for="b in extraBadges"
              :key="b.label"
              class="wp-badge"
              :class="b.variant ? `badge-${b.variant}` : ''"
            >
              <span class="wp-badge-lbl">{{ b.label }}</span>
              <span class="wp-badge-val">{{ b.value }}</span>
            </span>
          </div>
          <p v-if="description" class="wp-desc">{{ description }}</p>
          <div v-if="rows.length" class="wp-colors">
            <div v-for="(r, i) in rows" :key="r.label + i" class="wp-chip">
              <span class="wp-chip-swatch" :style="{ background: r.color }" />
              <span class="wp-chip-name">{{ r.legend || r.label }}</span>
            </div>
          </div>
        </div>
      </transition>
    </div>

    <!-- SECTION 3: Queries -->
    <div class="qe-section">
      <div class="qe-header" @click="queriesCollapsed = !queriesCollapsed">
        <div class="qe-header-left">
          <TfoIcon :icon="queriesCollapsed ? 'chevron-right' : 'chevron-down'" :size="14" class="sq-chevron" />
          <TfoIcon icon="query-queue" :size="14" class="sq-section-icon" />
          <span class="qe-label">Queries ({{ enabledCount }}/{{ rows.length }})</span>
        </div>
        <div class="qe-header-right" @click.stop>
          <button
            v-if="!queriesCollapsed"
            class="qe-run-all"
            :disabled="loading"
            @click="emit('run-all')"
          >
            <TfoIcon icon="play" :size="12" /> Run All
          </button>
        </div>
      </div>
      <transition name="tfo-qe-slide">
        <div v-show="!queriesCollapsed" class="qe-body">
          <div
            v-for="(row, i) in rows"
            :key="row.label + i"
            class="qe-row-card"
            :class="{ 'is-disabled': !row.enabled }"
          >
            <!-- Top bar: badge + datasource + dialect tabs + actions -->
            <div class="qe-topbar">
              <span class="qe-letter" :style="{ background: row.color }">{{ String.fromCharCode(65 + i) }}</span>
              <select
                class="qe-ds-select"
                :value="row.datasource || 'Metric'"
                @change="emit('update-datasource', i, ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="ds in DATASOURCES" :key="ds">{{ ds }}</option>
              </select>
              <div class="qe-tabs">
                <button
                  v-for="d in DIALECTS"
                  :key="d.value"
                  class="qe-tab"
                  :class="{ 'is-active': (row.dialect || 'tfql') === d.value }"
                  @click.stop="emit('update-dialect', i, d.value)"
                >{{ d.label }}</button>
              </div>
              <div style="flex: 1" />
              <button
                class="qe-act-btn"
                :disabled="!!row.loading"
                title="Run"
                @click.stop="emit('run-query', i)"
              >
                <TfoIcon icon="play" :size="12" />
              </button>
              <button class="qe-act-btn" title="Copy" @click.stop="copyToClipboard(row.query)">
                <TfoIcon icon="copy" :size="12" />
              </button>
              <button class="qe-act-btn is-danger" title="Remove" @click.stop="emit('remove-query', i)">
                <TfoIcon icon="close" :size="12" />
              </button>
            </div>
            <!-- Query textarea -->
            <textarea
              class="qe-textarea"
              :value="row.query"
              rows="2"
              spellcheck="false"
              @input="emit('update-query', i, ($event.target as HTMLTextAreaElement).value)"
            />
            <!-- Legend row -->
            <div class="qe-legend-row">
              <span class="qe-legend-lbl">Legend:</span>
              <input
                class="qe-legend-input"
                :value="row.legend || row.label"
                @input="emit('update-legend', i, ($event.target as HTMLInputElement).value)"
              />
              <span class="qe-legend-tag">
                <TfoIcon icon="tag" :size="10" />
                {{ row.legendTemplate || '__name__' }}
              </span>
              <button class="qe-legend-arrow"><TfoIcon icon="chevron-down" :size="12" /></button>
            </div>
          </div>
          <button class="sq-add-btn" @click="emit('add-query')">
            <TfoIcon icon="add" :size="14" /> Add Query
          </button>
        </div>
      </transition>
    </div>

  </div>
</template>
