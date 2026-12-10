<script setup lang="ts">
// TfoTableActionMenu — the GLOBAL "Action" column overflow menu (⋮). A single
// icon button that opens a dropdown of row actions. Use when a row has several
// actions (view/edit/duplicate/delete) that would crowd an inline icon row.
// Use in a column render:
//   render: (row) => h(TfoTableActionMenu, {
//     actions: [
//       { key: 'view', label: 'View', icon: 'carbon:magnify' },
//       { key: 'edit', label: 'Edit', icon: 'carbon:edit' },
//       { type: 'divider' },
//       { key: 'delete', label: 'Delete', icon: 'carbon:trash-can', danger: true },
//     ],
//     onAction: (key) => handle(key, row),
//   })
import { computed, h } from 'vue'
import { NDropdown } from 'naive-ui'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'

export interface TableActionItem {
  key?: string
  label?: string
  /** Icon name — bare names (e.g. "magnify") resolve as carbon via TfoIcon. */
  icon?: string
  danger?: boolean
  disabled?: boolean
  /** Render a divider row instead of an action. */
  type?: 'divider'
}

const props = withDefaults(defineProps<{ actions: TableActionItem[] }>(), {
  actions: () => [],
})
const emit = defineEmits<{ (e: 'action', key: string): void }>()

const options = computed(() =>
  props.actions.map((a, i) => {
    if (a.type === 'divider') {
      return { type: 'divider' as const, key: `divider-${i}` }
    }
    // Capture the narrowed icon string so the closure below keeps the narrowing
    // (TS won't narrow `a.icon` across the function boundary otherwise).
    const iconName: string | undefined = a.icon
    return {
      key: a.key ?? `action-${i}`,
      label: a.label,
      disabled: a.disabled,
      // Use TfoIcon (not raw @iconify/vue Icon) so bare names like "magnify"
      // auto-resolve to "carbon:magnify" — raw Icon requires the prefix and
      // silently renders nothing for bare names.
      icon: iconName ? () => h(TfoIcon, { icon: iconName, size: 16 }) : undefined,
      props: a.danger ? { class: 'tfo-action-menu-item--danger' } : undefined,
    }
  }),
)

function onSelect(key: string | number) {
  emit('action', String(key))
}
</script>

<template>
  <NDropdown
    trigger="click"
    placement="bottom-end"
    class="tfo-action-menu-dropdown"
    :options="options"
    @select="onSelect"
  >
    <button
      type="button"
      class="tfo-action-menu-btn"
      aria-label="Row actions"
      @click.stop
    >
      <TfoIcon icon="overflow-menu-vertical" :size="16" />
    </button>
  </NDropdown>
</template>

<style scoped src="@/platform/styles/components/_tfo-table-action-menu.scss"></style>
