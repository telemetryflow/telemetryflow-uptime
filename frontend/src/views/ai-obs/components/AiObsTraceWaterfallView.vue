<script setup lang="ts">
/**
 * AiObsTraceWaterfallView — thin wrapper over the platform TfoTraceWaterfall,
 * fed the aggregated AI-Obs waterfall nodes (model::operation) + position fn.
 */
import { TfoTraceWaterfall } from "@/platform";
import type { FlatAggNode, AggWaterfallNode, Span } from "@/types";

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
    :nodes="nodes"
    :trace-duration="traceDuration"
    :span-color="spanColor"
    :position="position"
    @span-click="$emit('span-click', $event)"
    @toggle-node="$emit('toggle-node', $event)"
    @expand-all="$emit('expand-all')"
    @collapse-all="$emit('collapse-all')"
  />
</template>
