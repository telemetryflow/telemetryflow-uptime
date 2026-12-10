<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoGraphNode,
  type NodeGraphNode,
  type NodeGraphEdge,
  type GraphLegendItem,
} from "@/platform";
import type { Organization, Workspace, Tenant } from "@/types";

interface TenancyGraphNode {
  id: string;
  name: string;
  slug: string;
  type: "organization" | "workspace" | "tenant";
  parentId?: string;
  childCount: number;
  description?: string;
}

const props = defineProps<{
  organizations: Organization[];
  workspaces: Workspace[];
  tenants: Tenant[];
}>();

const { t } = useI18n();

// Domain → graph model (node/edge build kept from the hand-rolled canvas).
const graphData = computed(() => {
  const nodes: TenancyGraphNode[] = [];
  const edges: NodeGraphEdge[] = [];

  // Organizations that actually have workspaces.
  const orgIds = new Set(props.workspaces.map((w) => w.organizationId));
  const relevantOrgs = props.organizations.filter((o) => orgIds.has(o.id));

  relevantOrgs.forEach((org) => {
    const wsCount = props.workspaces.filter((w) => w.organizationId === org.id).length;
    nodes.push({
      id: org.id,
      name: org.name,
      slug: org.slug,
      type: "organization",
      childCount: wsCount,
      description: org.description,
    });
  });

  props.workspaces.forEach((ws) => {
    const tenantCount = props.tenants.filter((tn) => tn.workspaceId === ws.id).length;
    nodes.push({
      id: ws.id,
      name: ws.name,
      slug: ws.slug,
      type: "workspace",
      parentId: ws.organizationId,
      childCount: tenantCount,
      description: ws.description,
    });
    edges.push({ source: ws.organizationId, target: ws.id });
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
  if (type === "organization") return t("tenancy.workspaces.graph.organization");
  if (type === "workspace") return t("tenancy.workspaces.graph.workspace");
  if (type === "tenant") return t("tenancy.workspaces.graph.tenant");
  return type.charAt(0).toUpperCase() + type.slice(1);
}

function getParentName(node: TenancyGraphNode): string {
  if (node.type === "workspace") {
    const org = props.organizations.find((o) => o.id === node.parentId);
    return org?.name || t("tenancy.workspaces.graph.unknown");
  }
  if (node.type === "tenant") {
    const ws = props.workspaces.find((w) => w.id === node.parentId);
    return ws?.name || t("tenancy.workspaces.graph.unknown");
  }
  return "";
}

// Entity type → status bucket. TfoGraphNode draws the node ring from status, so
// this approximates the old per-type border colour as closely as the status
// palette allows (organization = amber, tenant = green; workspace has no status
// equivalent → neutral).
function colorForType(type: TenancyGraphNode["type"]): string {
  if (type === "organization") return "#f59e0b";
  if (type === "tenant") return "#22c55e";
  return "#3b82f6";
}

// Standardized node tooltip rows — same i18n keys the old TfoTooltip used.
function buildNodeRows(node: TenancyGraphNode): NonNullable<NodeGraphNode["meta"]> {
  const rows: NonNullable<NodeGraphNode["meta"]> = [
    { label: t("tenancy.workspaces.graph.type"), value: typeLabel(node.type) },
    { label: t("tenancy.workspaces.graph.slug"), value: node.slug },
  ];
  if (node.type !== "organization") rows.push({ label: t("tenancy.workspaces.graph.parent"), value: getParentName(node) });
  if (node.description) rows.push({ label: t("tenancy.workspaces.graph.description"), value: node.description });
  if (node.childCount > 0)
    rows.push({
      label: node.type === "organization" ? t("tenancy.workspaces.graph.workspaces") : t("tenancy.workspaces.graph.tenants"),
      value: String(node.childCount),
    });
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
  { color: "#f59e0b", label: t("tenancy.workspaces.graph.organization") },
  { color: "#3b82f6", label: t("tenancy.workspaces.graph.workspace") },
  { color: "#22c55e", label: t("tenancy.workspaces.graph.tenant") },
]);
</script>

<template>
  <TfoGraphNode
    :nodes="graphNodes"
    :edges="graphEdges"
    :title="t('tenancy.workspaces.graph.modalTitle')"
    :subtitle="t('tenancy.workspaces.graph.modalSubtitle')"
    icon="carbon:network-4"
    default-layout="layered"
    :legend="legend"
    :count-label="t('tenancy.workspaces.graph.nodesLabel')"
  />
</template>
