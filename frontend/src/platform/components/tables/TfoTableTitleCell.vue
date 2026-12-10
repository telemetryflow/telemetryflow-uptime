<script setup lang="ts">
// TfoTableTitleCell — two-line table cell: a primary title with an optional
// muted subtitle. Drop into any TfoDataTable column render for the common
// "name + description" pattern (metrics catalog, dashboards list, providers…).
//
//   render: (row) => h(TfoTableTitleCell, {
//     title: row.name, subtitle: row.help, mono: true, accent: true,
//   })
interface Props {
  /** Primary (first-line) text. */
  title: string
  /** Optional muted second-line text. */
  subtitle?: string
  /** Render the title in the monospace font (identifiers, metric names). */
  mono?: boolean
  /** Use the brand accent color for the title instead of default text color. */
  accent?: boolean
  /** 'sm' renders a more compact title/subtitle (denser tables). */
  size?: 'default' | 'sm'
}
withDefaults(defineProps<Props>(), {
  subtitle: '',
  mono: false,
  accent: false,
  size: 'default',
})
</script>

<template>
  <div
    class="tfo-tt-cell"
    :class="{
      'tfo-tt-cell--mono': mono,
      'tfo-tt-cell--accent': accent,
      'tfo-tt-cell--sm': size === 'sm',
    }"
  >
    <span class="tfo-tt-cell__title">{{ title }}</span>
    <span
      v-if="subtitle"
      class="tfo-tt-cell__subtitle"
    >{{ subtitle }}</span>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-table-title-cell.scss"></style>
