<script setup lang="ts">
// TfoGrid — standard TFO responsive grid. Pure CSS grid (NOT naive NGrid, which
// only lays out its own `n-gi` children) so ANY child works. Use TfoGridItem for
// column spans. `minItemWidth` switches to auto-fill responsive columns.
import { computed } from "vue";

interface Props {
  /** Fixed column count (ignored when `minItemWidth` is set). */
  cols?: number;
  /** Gap between cells: number (px) or any CSS length. */
  gap?: number | string;
  /** When set, columns auto-fill at this minimum width (responsive). */
  minItemWidth?: string;
}
const props = withDefaults(defineProps<Props>(), { cols: 4, gap: 16 });

const gridStyle = computed(() => ({
  display: "grid",
  gap: typeof props.gap === "number" ? `${props.gap}px` : props.gap,
  gridTemplateColumns: props.minItemWidth
    ? `repeat(auto-fill, minmax(${props.minItemWidth}, 1fr))`
    : `repeat(${props.cols}, minmax(0, 1fr))`,
}));
</script>

<template>
  <div class="tfo-grid" :style="gridStyle">
    <slot />
  </div>
</template>
