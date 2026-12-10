<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  TfoGraphNode,
  type NodeGraphNode,
  type NodeGraphEdge,
  type GraphLegendItem,
} from '@/platform';
import type { Region, Organization, Workspace, Tenant } from '@/types';

interface TenancyGraphNode {
  id: string;
  name: string;
  slug?: string;
  code?: string;
  type: 'region' | 'organization' | 'workspace' | 'tenant';
  childCount: number;
  description?: string;
  parentId?: string;
}

const props = defineProps<{
  regions: Region[];
  organizations: Organization[];
  workspaces: Workspace[];
  tenants: Tenant[];
}>();

const { t } = useI18n();

// Domain → graph model (node/edge build kept from the hand-rolled canvas).
const graphData = computed(() => {
  const nodes: TenancyGraphNode[] = [];
  const edges: NodeGraphEdge[] = [];

  props.regions.forEach((region) => {
    const orgCount = props.organizations.filter((o) => o.regionId === region.id).length;
    nodes.push({
      id: region.id,
      name: region.name,
      code: region.code,
      type: 'region',
      childCount: orgCount,
      description: region.description,
    });
  });

  props.organizations.forEach((org) => {
    const wsCount = props.workspaces.filter((w) => w.organizationId === org.id).length;
    nodes.push({
      id: org.id,
      name: org.name,
      slug: org.slug,
      type: 'organization',
      childCount: wsCount,
      description: org.description,
      parentId: org.regionId,
    });
    if (org.regionId) edges.push({ source: org.regionId, target: org.id });
  });

  props.workspaces.forEach((ws) => {
    const tenantCount = props.tenants.filter((t) => t.workspaceId === ws.id).length;
    nodes.push({
      id: ws.id,
      name: ws.name,
      slug: ws.slug,
      type: 'workspace',
      childCount: tenantCount,
      description: ws.description,
      parentId: ws.organizationId,
    });
    if (ws.organizationId) edges.push({ source: ws.organizationId, target: ws.id });
  });

  props.tenants.forEach((tenant) => {
    nodes.push({
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      type: 'tenant',
      childCount: 0,
      description: tenant.description,
      parentId: tenant.workspaceId,
    });
    if (tenant.workspaceId) edges.push({ source: tenant.workspaceId, target: tenant.id });
  });

  return { nodes, edges };
});

function getTypeLabel(type: TenancyGraphNode['type']): string {
  switch (type) {
    case 'region': return t('tenancy.regions.graph.region');
    case 'organization': return t('tenancy.regions.graph.organization');
    case 'workspace': return t('tenancy.regions.graph.workspace');
    case 'tenant': return t('tenancy.regions.graph.tenant');
    default: return type;
  }
}

// Entity type → status bucket. TfoGraphNode draws the node ring from status, so
// this approximates the old per-type border colour as closely as the status
// palette allows (region = red, organization = amber, tenant = green; workspace
// has no status equivalent → neutral).
function colorForType(type: TenancyGraphNode['type']): string {
  switch (type) {
    case 'region': return '#ef4444';
    case 'organization': return '#f59e0b';
    case 'tenant': return '#22c55e';
    default: return '#3b82f6';
  }
}

// Standardized node tooltip rows — same i18n keys the old TfoTooltip used.
function buildNodeRows(node: TenancyGraphNode): NonNullable<NodeGraphNode['meta']> {
  const rows: NonNullable<NodeGraphNode['meta']> = [
    { label: t('tenancy.regions.graph.type'), value: getTypeLabel(node.type) },
  ];
  if (node.type === 'region' && node.code) rows.push({ label: t('tenancy.regions.graph.code'), value: node.code });
  if (node.type !== 'region' && node.slug) rows.push({ label: t('tenancy.regions.graph.slug'), value: node.slug });
  if (node.description) rows.push({ label: t('tenancy.regions.graph.description'), value: node.description });
  if (node.childCount > 0) rows.push({ label: t('tenancy.regions.graph.children'), value: String(node.childCount) });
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
  { color: '#ef4444', label: t('tenancy.regions.graph.region') },
  { color: '#f59e0b', label: t('tenancy.regions.graph.organization') },
  { color: '#3b82f6', label: t('tenancy.regions.graph.workspace') },
  { color: '#22c55e', label: t('tenancy.regions.graph.tenant') },
]);
</script>

<template>
  <TfoGraphNode
    :nodes="graphNodes"
    :edges="graphEdges"
    :title="t('tenancy.regions.graph.modalTitle')"
    :subtitle="t('tenancy.regions.graph.modalSubtitle')"
    icon="carbon:network-4"
    default-layout="layered"
    :legend="legend"
    :count-label="t('tenancy.regions.graph.nodesLabel')"
  />
</template>
