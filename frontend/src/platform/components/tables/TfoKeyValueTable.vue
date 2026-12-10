<script setup lang="ts">
import { computed } from 'vue'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'

interface Row {
  key: string
  value?: unknown
  type?: string
  /** info variant — leading svg icon for the key (carbon:* name). */
  icon?: string
  /** info variant — colorful font-color for the icon + label. */
  iconColor?: string
  /** info variant — colorful font-color for the value text. */
  valueColor?: string
  /** info variant — render the value monospace (IDs, key hints, timestamps). */
  mono?: boolean
  /** info variant — render the value via a `#value-<slot>` scoped slot,
   *  used to keep rich tag-colored values (NTag, progress, …) verbatim. */
  slot?: string
}

interface Props {
  data?: Record<string, unknown>
  rows?: Row[]
  title?: string
  icon?: string
  emptyText?: string
  copyable?: boolean
  showPath?: boolean
  /**
   * 'json' (default) — key | type | value, click-to-copy. Used across all
   * existing detail drawers.
   * 'info' — [icon] colorful label | value(slot), for key–value info tables
   * where the value keeps its own tag/badge design.
   */
  variant?: 'json' | 'info'
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  icon: 'carbon:list',
  emptyText: 'No data',
  copyable: true,
  showPath: false,
  variant: 'json',
})

const isInfo = computed(() => props.variant === 'info')
// info-variant rows are never click-to-copy (values carry interactive tags).
const rowsCopyable = computed(() => props.copyable && !isInfo.value)

const entries = computed<Row[]>(() => {
  if (props.rows) return props.rows
  if (!props.data) return []
  return Object.entries(props.data).map(([key, value]) => ({ key, value }))
})

function formatValue(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'object') return JSON.stringify(v, null, 0)
  return String(v)
}

function inferType(v: unknown): string {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'object') return Array.isArray(v) ? 'array' : 'object'
  return typeof v
}

function typeColor(t: string): string {
  const map: Record<string, string> = {
    string: '#3b82f6',
    number: '#22c55e',
    boolean: '#f59e0b',
    object: '#8b5cf6',
    array: '#ec4899',
    null: '#6b7280',
  }
  return map[t] ?? '#6b7280'
}

async function copyRow(key: string, value: unknown) {
  try {
    await navigator.clipboard.writeText(`${key}: ${formatValue(value)}`)
  } catch {}
}

function shortKey(key: string): string {
  if (!props.showPath) return key.split('.').pop() ?? key
  return key
}
</script>

<template>
  <div class="tfo-kv-table" :class="{ 'is-info': isInfo }">
    <div v-if="title" class="tfo-kv-table__head">
      <TfoIcon :icon="icon" :size="14" class="tfo-kv-table__head-icon" />
      <span class="tfo-kv-table__title">{{ title }}</span>
      <span v-if="entries.length" class="tfo-kv-table__count">{{ entries.length }}</span>
    </div>

    <div v-if="entries.length > 0" class="tfo-kv-table__body">
      <div
        v-for="(row, i) in entries"
        :key="row.key + i"
        class="tfo-kv-table__row"
        :class="{ 'is-copyable': rowsCopyable }"
        :title="rowsCopyable ? `Click to copy ${row.key}` : undefined"
        @click="rowsCopyable ? copyRow(row.key, row.value) : undefined"
      >
        <!-- info variant: [icon] colorful label | value(slot / colored text) -->
        <template v-if="isInfo">
          <span
            class="tfo-kv-table__key"
            :style="row.iconColor ? { color: row.iconColor } : undefined"
            :title="row.key"
          >
            <TfoIcon v-if="row.icon" :icon="row.icon" :size="13" class="tfo-kv-table__key-icon" />
            <span class="tfo-kv-table__key-text">{{ showPath ? row.key : shortKey(row.key) }}</span>
          </span>
          <span
            class="tfo-kv-table__val"
            :class="{ 'is-mono': row.mono }"
            :style="row.valueColor ? { color: row.valueColor } : undefined"
          >
            <slot v-if="row.slot" :name="`value-${row.slot}`" :row="row">{{ formatValue(row.value) }}</slot>
            <template v-else>{{ formatValue(row.value) }}</template>
          </span>
        </template>

        <!-- json variant (default): key | type | value -->
        <template v-else>
          <span class="tfo-kv-table__key" :title="row.key">{{ showPath ? row.key : shortKey(row.key) }}</span>
          <span
            class="tfo-kv-table__type"
            :style="{ color: typeColor(row.type ?? inferType(row.value)) }"
          >{{ row.type ?? inferType(row.value) }}</span>
          <span class="tfo-kv-table__val">{{ formatValue(row.value) }}</span>
        </template>
      </div>
    </div>

    <div v-else class="tfo-kv-table__empty">
      <TfoIcon icon="carbon:data-table" :size="18" />
      <span>{{ emptyText }}</span>
    </div>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-kv-table.scss"></style>
