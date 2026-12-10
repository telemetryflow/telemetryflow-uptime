<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    percentage?: number;
    label?: string;
    width?: number;
  }>(),
  {
    percentage: 0,
    width: 100,
  },
);

const barWidth = computed(() => Math.min(100, Math.max(0, props.percentage)));
const barColor = computed(() => {
  if (props.percentage > 60) return "var(--tfo-error)";
  if (props.percentage > 30) return "var(--tfo-warning)";
  return "var(--primary)";
});
</script>

<template>
  <div style="display:flex;align-items:center;gap:8px">
    <div
      :style="{ width: `${width}px`, height: '6px', background: 'rgba(128,128,128,0.12)', borderRadius: '3px', overflow: 'hidden', flexShrink: '0' }"
    >
      <div
        :style="{ width: `${barWidth}%`, height: '100%', borderRadius: '3px', transition: 'width 0.3s ease', background: barColor }"
      />
    </div>
    <span
      v-if="label !== ''"
      style="font-size:11px;font-weight:500;white-space:nowrap;color:var(--text-muted)"
    >
      <template v-if="label">{{ label }}</template>
      <template v-else>{{ percentage.toFixed(1) }}%</template>
    </span>
  </div>
</template>
