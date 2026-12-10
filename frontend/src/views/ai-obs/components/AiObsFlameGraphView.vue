<script setup lang="ts">
/**
 * AiObsFlameGraphView — thin wrapper that reuses the shared TfoTraceFlamegraph
 * (identical to APM's TraceFlameGraphView) for LLM trace visualization.
 */
import { TfoTraceFlamegraph } from "@/platform";
import type { AggFlameNode, Span } from "@/types";

defineProps<{
  levels: AggFlameNode[][];
  traceDuration: number;
  spanCount: number;
  isDarkMode: boolean;
  tooltipSize: {
    padding: number[];
    minWidth: number;
    cellPadding: number;
    labelFontSize: number;
    valueFontSize: number;
    valueFontWeight: number | string;
  };
  tooltipColors: { labelColor: string; valueColor: string; borderColor: string };
  spanColor: (span: Span) => string;
}>();

defineEmits<{
  "span-click": [span: Span];
}>();
</script>

<template>
  <TfoTraceFlamegraph
    v-bind="$props"
    @span-click="$emit('span-click', $event)"
  />
</template>
