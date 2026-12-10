<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoCard } from "@/platform";
import { SERIES_COLORS } from "@/platform/charts/chart-colors";
import type { QueryExample } from "../useMetricsData";

interface Props {
  examples: QueryExample[];
}
defineProps<Props>();

const emit = defineEmits<{
  apply: [query: string];
}>();

const { t } = useI18n();

function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r}, ${g}, ${b}`;
}

// Per-example colored tag, cycling the brand series palette.
function qexTagStyle(index: number): Record<string, string> {
  const color = (SERIES_COLORS[index % SERIES_COLORS.length] as string) ?? "#3b82f6";
  const rgb = hexToRgb(color);
  return {
    background: `rgba(${rgb}, 0.16)`,
    color,
    border: `1px solid rgba(${rgb}, 0.42)`,
  };
}
</script>

<template>
  <TfoCard :title="t('telemetry.metrics.queryExamples')" icon="code">
    <div class="query-examples">
      <button
        v-for="(example, index) in examples"
        :key="example.label"
        type="button"
        class="qex-row"
        @click="emit('apply', example.query)"
      >
        <span class="qex-tag" :style="qexTagStyle(index)">{{ example.label }}</span>
        <code class="qex-code">{{ example.query }}</code>
      </button>
    </div>
  </TfoCard>
</template>
