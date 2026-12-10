<script setup lang="ts">
import { computed } from "vue";
import { NTooltip } from "naive-ui";
import type { HealthStatus } from "@/types/ai-intelligence";

const props = defineProps<{
  score: number;
  status: HealthStatus;
  size?: "small" | "medium" | "large";
}>();

const size = computed(() => props.size ?? "medium");

const dimensions = computed(() => {
  const map = {
    small: { ring: 48, stroke: 4, font: 12 },
    medium: { ring: 72, stroke: 6, font: 16 },
    large: { ring: 100, stroke: 8, font: 22 },
  };
  return map[size.value];
});

const radius = computed(() => (dimensions.value.ring - dimensions.value.stroke) / 2);
const circumference = computed(() => 2 * Math.PI * radius.value);
const offset = computed(() => circumference.value - (props.score / 100) * circumference.value);

function statusColor(status: HealthStatus): string {
  const map: Record<HealthStatus, string> = {
    healthy: "#22c55e",
    warning: "#f59e0b",
    degrading: "#f97316",
    critical: "#ef4444",
    failing: "#dc2626",
  };
  return map[status] ?? "#94a3b8";
}

function statusLabel(status: HealthStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}
</script>

<template>
  <NTooltip>
    <template #trigger>
      <div
        class="health-gauge"
        :style="{ width: dimensions.ring + 'px', height: dimensions.ring + 'px' }"
      >
        <svg
          :width="dimensions.ring"
          :height="dimensions.ring"
          class="gauge-svg"
        >
          <circle
            :cx="dimensions.ring / 2"
            :cy="dimensions.ring / 2"
            :r="radius"
            fill="none"
            :stroke-width="dimensions.stroke"
            stroke="var(--n-border-color, #e5e7eb)"
          />
          <circle
            :cx="dimensions.ring / 2"
            :cy="dimensions.ring / 2"
            :r="radius"
            fill="none"
            :stroke-width="dimensions.stroke"
            :stroke="statusColor(status)"
            :stroke-dasharray="circumference"
            :stroke-dashoffset="offset"
            stroke-linecap="round"
            class="gauge-progress"
            :style="{ transform: `rotate(-90deg)`, transformOrigin: `${dimensions.ring / 2}px ${dimensions.ring / 2}px` }"
          />
        </svg>
        <div
          class="gauge-value"
          :style="{ fontSize: dimensions.font + 'px', color: statusColor(status) }"
        >
          {{ score }}
        </div>
      </div>
    </template>
    {{ statusLabel(status) }} ({{ score }}/100)
  </NTooltip>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/predictive-maintenance/components/HealthScoreGauge.scss"></style>
