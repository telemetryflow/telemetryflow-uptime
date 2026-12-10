<script setup lang="ts">
// Purdue Map — the zone/link topology rendered as the reusable TfoNodeGraph
// inside ONE TfoSectionCard. Nodes = Purdue zones (level carried via meta),
// edges = allowed (green) / cross-zone violation (red) links.
import { TfoSectionCard, TfoGraphNode, type NodeGraphNode, type NodeGraphEdge } from '@/platform';

defineProps<{
  title: string;
  graphTitle: string;
  nodes: NodeGraphNode[];
  edges: NodeGraphEdge[];
  loading: boolean;
  emptyText: string;
}>();
</script>

<template>
  <TfoSectionCard :title="title" icon="carbon:network-3">
    <TfoGraphNode
      :nodes="nodes"
      :edges="edges"
      :loading="loading"
      :title="graphTitle"
      icon="carbon:network-3"
      default-layout="layered"
      :height="520"
      :empty-text="emptyText"
    />
  </TfoSectionCard>
</template>
