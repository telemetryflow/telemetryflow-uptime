<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  current: number;
  min: number;
  max: number;
  label?: string;
  size?: number;
}>();

const size = computed(() => props.size || 120);
const strokeWidth = computed(() => Math.max(6, size.value * 0.08));
const radius = computed(() => (size.value - strokeWidth.value) / 2);
const circumference = computed(() => 2 * Math.PI * radius.value);
const center = computed(() => size.value / 2);

const utilization = computed(() => {
  const range = props.max - props.min;
  if (range <= 0) return 0;
  return ((props.current - props.min) / range) * 100;
});

const color = computed(() => {
  const pct = utilization.value;
  if (pct < 70) return '#18a058';
  if (pct < 90) return '#f0a020';
  return '#d03050';
});

const dashArray = computed(() => {
  const filled = (utilization.value / 100) * circumference.value;
  return `${filled} ${circumference.value}`;
});

const formattedCurrent = computed(() => props.current.toFixed(1));
const formattedPct = computed(() => Math.round(utilization.value) + '%');
</script>

<template>
  <div class="acu-gauge">
    <svg
      :width="size"
      :height="size"
      :viewBox="`0 0 ${size} ${size}`"
    >
      <!-- Background circle -->
      <circle
        :cx="center"
        :cy="center"
        :r="radius"
        fill="none"
        stroke="var(--n-border-color)"
        :stroke-width="strokeWidth"
        stroke-linecap="round"
      />
      <!-- Filled arc -->
      <circle
        :cx="center"
        :cy="center"
        :r="radius"
        fill="none"
        :stroke="color"
        :stroke-width="strokeWidth"
        :stroke-dasharray="dashArray"
        stroke-linecap="round"
        transform="rotate(-90)"
        :transform-origin="`${center} ${center}`"
        style="transition: stroke-dasharray 0.5s ease, stroke 0.3s ease"
      />
    </svg>
    <div class="gauge-label">
      <div
        class="gauge-value"
        :style="{ color }"
      >
        {{ formattedCurrent }}
      </div>
      <div class="gauge-pct">
        {{ formattedPct }}
      </div>
      <div
        v-if="label"
        class="gauge-name"
      >
        {{ label }}
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-aurora/components/ACUGauge.scss"></style>
