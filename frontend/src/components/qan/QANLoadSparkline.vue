<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    data: number[];
    width?: number;
    height?: number;
  }>(),
  {
    width: 80,
    height: 20,
  },
);

const bars = computed(() => {
  if (!props.data.length) return [];
  const max = Math.max(...props.data, 1);
  const barW = props.width / props.data.length;
  return props.data.map((v) => {
    const barH = Math.max(1, (v / max) * props.height);
    const ratio = v / max;
    return {
      width: Math.max(1, barW - 1),
      height: barH,
      color: ratio > 0.8 ? "var(--tfo-error)" : ratio > 0.5 ? "var(--tfo-warning)" : "var(--tfo-success)",
    };
  });
});
</script>

<template>
  <div
    v-if="data.length"
    :style="{ width: `${width}px`, height: `${height}px`, display: 'flex', alignItems: 'flex-end', gap: '1px' }"
  >
    <div
      v-for="(bar, i) in bars"
      :key="i"
      :style="{ width: `${bar.width}px`, height: `${bar.height}px`, background: bar.color, borderRadius: '1px', minWidth: '1px', transition: 'height 0.3s ease' }"
    />
  </div>
  <span
    v-else
    style="color:var(--text-muted);font-size:10px"
  >—</span>
</template>
