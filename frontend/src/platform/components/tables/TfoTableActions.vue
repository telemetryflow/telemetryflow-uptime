<script setup lang="ts">
// TfoTableActions — the GLOBAL design for a datatable "Action" column. A row of
// compact icon buttons with consistent theming (hover/focus/danger states) so
// every table's actions look identical. Use in a column render:
//   render: (row) => h(TfoTableActions, {
//     actions: [
//       { key: 'view', icon: 'magnify', label: 'View' },
//       { key: 'edit', icon: 'edit', label: 'Edit' },
//       { key: 'delete', icon: 'trash-can', label: 'Delete', variant: 'danger' },
//     ],
//     onAction: (key) => handle(key, row),
//   })
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'

interface TableAction {
  key: string
  icon: string
  label: string
  variant?: 'default' | 'primary' | 'danger'
  disabled?: boolean
}

withDefaults(defineProps<{ actions: TableAction[] }>(), { actions: () => [] })
const emit = defineEmits<{ (e: 'action', key: string): void }>()
</script>

<template>
  <div class="tfo-table-actions">
    <button
      v-for="a in actions"
      :key="a.key"
      type="button"
      class="tfo-table-action-btn"
      :class="[a.variant ? `is-${a.variant}` : '', { 'is-disabled': a.disabled }]"
      :disabled="a.disabled"
      :aria-label="a.label"
      :title="a.label"
      @click.stop="!a.disabled && emit('action', a.key)"
    >
      <TfoIcon :icon="a.icon" :size="16" />
    </button>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-table-actions.scss"></style>
