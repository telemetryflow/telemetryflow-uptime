<script setup lang="ts">
// TfoGridItem — a cell inside TfoGrid. Optional `span` widens the cell across
// multiple columns (`grid-column: span N`).
import { computed } from "vue";

const props = withDefaults(defineProps<{ span?: number }>(), { span: 1 });

const itemStyle = computed(() =>
  props.span && props.span > 1 ? { gridColumn: `span ${props.span}` } : {},
);
</script>

<template>
  <div class="tfo-grid-item" :style="itemStyle">
    <slot />
  </div>
</template>
