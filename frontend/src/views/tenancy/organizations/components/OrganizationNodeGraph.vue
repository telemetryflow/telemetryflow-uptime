<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  TfoGraphNode,
  type NodeGraphNode,
  type NodeGraphEdge,
  type GraphLegendItem,
} from '@/platform';
import type { Organization, Workspace } from '@/types';

interface TenancyGraphNode {
  id: string;
  name: string;
  slug: string;
  type: 'organization' | 'workspace';
  childCount: number;
  description?: string;
}

const props = defineProps<{
  organizations: Organization[];
  workspaces: Workspace[];
}>();

const { t } = useI18n();

// Domain → graph model (node/edge build kept from the hand-rolled canvas).
const graphData = computed(() => {
  const nodes: TenancyGraphNode[] = [];
  const edges: NodeGraphEdge[] = [];

  props.organizations.forEach((org) => {
    const wsCount = props.workspaces.filter((w) => w.organizationId === org.id).length;
    nodes.push({
      id: org.id,
      name: org.name,
      slug: org.slug,
      type: 'organization',
      childCount: wsCount,
      description: org.description,
    });
  });

  props.workspaces.forEach((ws) => {
    nodes.push({
      id: ws.id,
      name: ws.name,
      slug: ws.slug,
      type: 'workspace',
      childCount: 0,
      description: ws.description,
    });
    edges.push({ source: ws.organizationId, target: ws.id });
  });

  return { nodes, edges };
});

// Entity type → ring colour (matches the legend swatch). TfoGraphNode draws the
// ring from an explicit per-node colour when given, so tenancy nodes keep their
// true per-type colours (the status palette can't express the entity types).
function colorForType(type: TenancyGraphNode['type']): string {
  return type === 'organization' ? '#f59e0b' : '#3b82f6';
}

// Standardized node tooltip rows — same i18n keys the old TfoTooltip used.
function buildNodeRows(node: TenancyGraphNode): NonNullable<NodeGraphNode['meta']> {
  const rows: NonNullable<NodeGraphNode['meta']> = [
    {
      label: t('tenancy.orgs.graph.type'),
      value:
        node.type === 'organization'
          ? t('tenancy.orgs.graph.organization')
          : t('tenancy.orgs.graph.workspace'),
    },
    { label: t('tenancy.orgs.graph.slug'), value: node.slug },
  ];
  if (node.description) rows.push({ label: t('tenancy.orgs.graph.description'), value: node.description });
  if (node.type === 'organization') rows.push({ label: t('tenancy.orgs.graph.workspaces'), value: String(node.childCount) });
  return rows;
}

const graphNodes = computed<NodeGraphNode[]>(() =>
  graphData.value.nodes.map((node) => ({
    id: node.id,
    label: node.name,
    kind: node.type,
    color: colorForType(node.type),
    meta: buildNodeRows(node),
  })),
);

const graphEdges = computed<NodeGraphEdge[]>(() => graphData.value.edges);

// Per-type legend (old labels + old border colours).
const legend = computed<GraphLegendItem[]>(() => [
  { color: '#f59e0b', label: t('tenancy.orgs.graph.organization') },
  { color: '#3b82f6', label: t('tenancy.orgs.graph.workspace') },
]);
</script>

<template>
  <TfoGraphNode
    :nodes="graphNodes"
    :edges="graphEdges"
    :title="t('tenancy.orgs.graph.modalTitle')"
    :subtitle="t('tenancy.orgs.graph.modalSubtitle')"
    icon="carbon:network-4"
    default-layout="layered"
    :legend="legend"
    :count-label="t('tenancy.orgs.graph.nodesLabel')"
  />
</template>
