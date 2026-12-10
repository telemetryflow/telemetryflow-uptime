<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoGraphNode,
  type NodeGraphNode,
  type NodeGraphEdge,
  type GraphLegendItem,
} from "@/platform";
import type { Workspace, Tenant } from "@/types";

interface TenancyGraphNode {
  id: string;
  name: string;
  slug: string;
  type: "workspace" | "tenant";
  parentId?: string;
  childCount: number;
  description?: string;
}

const props = defineProps<{
  workspaces: Workspace[];
  tenants: Tenant[];
}>();

const { t } = useI18n();

// Domain → graph model (node/edge build kept from the hand-rolled canvas).
const graphData = computed(() => {
  const nodes: TenancyGraphNode[] = [];
  const edges: NodeGraphEdge[] = [];

  // Workspaces that actually have tenants.
  const wsIds = new Set(props.tenants.map((tn) => tn.workspaceId));
  const relevantWs = props.workspaces.filter((w) => wsIds.has(w.id));

  relevantWs.forEach((ws) => {
    const tenantCount = props.tenants.filter((tn) => tn.workspaceId === ws.id).length;
    nodes.push({
      id: ws.id,
      name: ws.name,
      slug: ws.slug,
      type: "workspace",
      childCount: tenantCount,
      description: ws.description,
    });
  });

  props.tenants.forEach((tenant) => {
    nodes.push({
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      type: "tenant",
      parentId: tenant.workspaceId,
      childCount: 0,
      description: tenant.description,
    });
    edges.push({ source: tenant.workspaceId, target: tenant.id });
  });

  return { nodes, edges };
});

function typeLabel(type: string): string {
  if (type === "workspace") return t("tenancy.tenants.graph.workspace");
  if (type === "tenant") return t("tenancy.tenants.graph.tenant");
  return type.charAt(0).toUpperCase() + type.slice(1);
}

function getWorkspaceName(node: TenancyGraphNode): string {
  if (node.type === "tenant") {
    const ws = props.workspaces.find((w) => w.id === node.parentId);
    return ws?.name || t("tenancy.tenants.graph.unknown");
  }
  return "";
}

// Entity type → status bucket. TfoGraphNode draws the node ring from status, so
// this approximates the old per-type border colour as closely as the status
// palette allows (tenant = green; workspace has no status equivalent → neutral).
function colorForType(type: TenancyGraphNode["type"]): string {
  return type === "tenant" ? "#22c55e" : "#3b82f6";
}

// Standardized node tooltip rows — same i18n keys the old TfoTooltip used.
function buildNodeRows(node: TenancyGraphNode): NonNullable<NodeGraphNode["meta"]> {
  const rows: NonNullable<NodeGraphNode["meta"]> = [
    { label: t("tenancy.tenants.graph.type"), value: typeLabel(node.type) },
    { label: t("tenancy.tenants.graph.slug"), value: node.slug },
  ];
  if (node.type === "tenant") rows.push({ label: t("tenancy.tenants.graph.workspace"), value: getWorkspaceName(node) });
  if (node.description) rows.push({ label: t("tenancy.tenants.graph.description"), value: node.description });
  if (node.type === "workspace") rows.push({ label: t("tenancy.tenants.graph.tenants"), value: String(node.childCount) });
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
  { color: "#3b82f6", label: t("tenancy.tenants.graph.workspace") },
  { color: "#22c55e", label: t("tenancy.tenants.graph.tenant") },
]);
</script>

<template>
  <TfoGraphNode
    :nodes="graphNodes"
    :edges="graphEdges"
    :title="t('tenancy.tenants.graph.modalTitle')"
    :subtitle="t('tenancy.tenants.graph.modalSubtitle')"
    icon="carbon:network-4"
    default-layout="layered"
    :legend="legend"
    :count-label="t('tenancy.tenants.graph.nodesLabel')"
  />
</template>
