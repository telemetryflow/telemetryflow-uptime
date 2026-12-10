<script setup lang="ts">
import { TfoTraceWaterfall } from "@/platform";
import type { FlatAggNode, AggWaterfallNode } from "@/types";
import type { Span } from "@/types";

defineProps<{
  nodes: FlatAggNode[];
  traceDuration: number;
  spanColor: (span: Span) => string;
  position: (node: AggWaterfallNode) => { left: string; width: string };
}>();

defineEmits<{
  "span-click": [span: Span];
  "toggle-node": [nodeId: string];
  "expand-all": [];
  "collapse-all": [];
}>();
</script>

<template>
  <TfoTraceWaterfall
    v-bind="$props"
    @span-click="$emit('span-click', $event)"
    @toggle-node="$emit('toggle-node', $event)"
    @expand-all="$emit('expand-all')"
    @collapse-all="$emit('collapse-all')"
  />
</template>
