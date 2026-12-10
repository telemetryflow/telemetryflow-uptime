<script setup lang="ts">
/**
 * TfoKeyValueColor — the STANDARD TFO colorful key–value table.
 *
 * Canonical component for any "key: value" info section in detail drawers /
 * panels: each row renders a leading svg icon + a colorful font-color label,
 * and the value keeps its own design (plain text, mono, or a tag/badge/progress
 * passed through the `#value-<slot>` scoped slot). Header shows the title,
 * section icon, and an auto count badge.
 *
 * Prefer this over hand-rolled `<table>` / `<dl>` markup and over
 * `TfoKeyValueTable variant="info"` written by hand — this is the named,
 * discoverable standard. It is a thin wrapper over the shared
 * `TfoKeyValueTable` info variant so styling stays single-sourced.
 *
 * @example
 * <TfoKeyValueColor :title="t('...')" icon="carbon:information" :rows="rows">
 *   <template #value-status><NTag type="success">Active</NTag></template>
 * </TfoKeyValueColor>
 */
import TfoKeyValueTable from '@/platform/components/tables/TfoKeyValueTable.vue'

export interface ColorKeyValueRow {
  /** Row label (already localized). */
  key: string
  /** Fallback value when no `slot` is given (string/number/null…). */
  value?: unknown
  /** Leading svg icon for the label (carbon:* name). */
  icon?: string
  /** Colorful font-color for the icon + label. */
  iconColor?: string
  /** Colorful font-color for the value text. */
  valueColor?: string
  /** Render the value monospace (IDs, key hints, timestamps). */
  mono?: boolean
  /** Render the value via a `#value-<slot>` scoped slot to keep a tag/badge/progress design. */
  slot?: string
}

interface Props {
  rows: ColorKeyValueRow[]
  /** Section header title. */
  title?: string
  /** Section header icon (carbon:* name). */
  icon?: string
  /** Empty-state text when `rows` is empty. */
  emptyText?: string
}

withDefaults(defineProps<Props>(), {
  title: '',
  icon: 'carbon:list',
  emptyText: 'No data',
})
</script>

<template>
  <TfoKeyValueTable
    variant="info"
    :rows="rows"
    :title="title"
    :icon="icon"
    :empty-text="emptyText"
    :copyable="false"
  >
    <!-- Forward every `#value-*` scoped slot so callers keep their tag values. -->
    <template
      v-for="(_, name) in $slots"
      :key="name"
      #[name]="slotProps"
    >
      <slot :name="name" v-bind="slotProps" />
    </template>
  </TfoKeyValueTable>
</template>
