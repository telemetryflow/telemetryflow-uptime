<script setup lang="ts">
// TfoTableHeaderCell — two-line column header: a bold label with a small muted
// caption beneath it. Drop into a TfoDataTable column's `title` render slot to
// give each column an explanatory subtitle.
//
//   title: () => h(TfoTableHeaderCell, {
//     label: t('telemetry.metrics.cardinality'),
//     caption: t('telemetry.metrics.cardinalityCaption'),
//     align: 'right',
//   })
interface Props {
  /** Column label (first line). */
  label: string
  /** Muted caption (second line). */
  caption?: string
  /** Header alignment — match the column's own `align`. */
  align?: 'left' | 'center' | 'right'
}
withDefaults(defineProps<Props>(), {
  caption: '',
  align: 'left',
})
</script>

<template>
  <div
    class="tfo-th-cell"
    :class="`tfo-th-cell--${align}`"
  >
    <span class="tfo-th-cell__label">{{ label }}</span>
    <span
      v-if="caption"
      class="tfo-th-cell__caption"
    >{{ caption }}</span>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-table-header-cell.scss"></style>
