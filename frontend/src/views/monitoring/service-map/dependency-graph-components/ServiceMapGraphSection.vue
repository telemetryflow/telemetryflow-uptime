<script setup lang="ts">
// ServiceMapGraphSection — the dependency graph. Reuses the shared TfoNodeGraph
// (canvas nodes + edges, legend / zoom / expand) wrapped in ONE TfoSectionCard
// per the chart-grouping rule. Services → nodes, dependencies → edges (edge
// color reflects error rate). Node click bubbles up to open the detail drawer.
import { useI18n } from "vue-i18n";
import {
  TfoSectionCard,
  TfoGraphNode,
  TfoBadge,
  type NodeGraphNode,
  type NodeGraphEdge,
} from "@/platform";

defineProps<{
  nodes: NodeGraphNode[];
  edges: NodeGraphEdge[];
  loading: boolean;
}>();

const emit = defineEmits<{ "node-click": [node: NodeGraphNode] }>();

const { t } = useI18n();
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.serviceMap.dg.graphTitle')"
    icon="carbon:network-3"
  >
    <template #actions>
      <TfoBadge variant="info">{{ nodes.length }}</TfoBadge>
    </template>

    <TfoGraphNode
      :nodes="nodes"
      :edges="edges"
      :title="t('monitoring.serviceMap.dg.graphTitle')"
      icon="carbon:network-3"
      default-layout="force"
      :height="nodes.length ? 560 : 300"
      :loading="loading"
      :empty-text="t('monitoring.serviceMap.dg.emptyBody')"
      @node-click="(n: NodeGraphNode) => emit('node-click', n)"
    />
  </TfoSectionCard>
</template>
