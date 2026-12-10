<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoGraphNode,
  type NodeGraphNode,
  type NodeGraphEdge,
  type GraphLegendItem,
} from "@/platform";
import type { Region, Organization, Workspace, Tenant } from "@/types";
import type { ApiKey } from "@/types/apikey";

const { t } = useI18n();

type TenancyNodeType = "region" | "organization" | "workspace" | "tenant" | "apikey";

interface TenancyGraphNode {
  id: string;
  name: string;
  slug?: string;
  code?: string;
  type: TenancyNodeType;
  childCount: number;
  description?: string;
  parentId?: string;
  keyHint?: string;
  locationPath?: string; // Full hierarchy path: Region › Org › WS › Tenant
}

interface TenancyGraphEdge {
  id: string;
  source: string;
  target: string;
}

const props = defineProps<{
  apiKeys: ApiKey[];
  regions: Region[];
  organizations: Organization[];
  workspaces: Workspace[];
  tenants: Tenant[];
}>();

// Per-entity ring colours (legacy hex values — colour encodes TYPE, not health).
const TYPE_COLOR: Record<TenancyNodeType, string> = {
  region: "#ef4444",
  organization: "#f59e0b",
  workspace: "#3b82f6",
  tenant: "#22c55e",
  apikey: "#8b5cf6",
};

function colorForType(type: TenancyNodeType): string {
  return TYPE_COLOR[type];
}

// Build graph from all entities (same nodes + hierarchy edges as the legacy canvas).
const graphData = computed(() => {
  const nodes: TenancyGraphNode[] = [];
  const edges: TenancyGraphEdge[] = [];

  // Add region nodes
  props.regions.forEach((region) => {
    const orgCount = props.organizations.filter(
      (o) => o.regionId === region.id,
    ).length;
    nodes.push({
      id: region.id,
      name: region.name,
      code: region.code,
      type: "region",
      childCount: orgCount,
      description: region.description,
    });
  });

  // Add organization nodes and edges
  props.organizations.forEach((org) => {
    const wsCount = props.workspaces.filter(
      (w) => w.organizationId === org.id,
    ).length;
    nodes.push({
      id: org.id,
      name: org.name,
      slug: org.slug,
      type: "organization",
      childCount: wsCount,
      description: org.description,
      parentId: org.regionId,
    });

    if (org.regionId) {
      edges.push({
        id: `${org.regionId}->${org.id}`,
        source: org.regionId,
        target: org.id,
      });
    }
  });

  // Add workspace nodes and edges
  props.workspaces.forEach((ws) => {
    const tenantCount = props.tenants.filter(
      (t) => t.workspaceId === ws.id,
    ).length;
    // If no tenants, count direct API keys as children
    const directApiKeyCount =
      tenantCount === 0
        ? props.apiKeys.filter((k) => k.workspaceId === ws.id).length
        : 0;
    nodes.push({
      id: ws.id,
      name: ws.name,
      slug: ws.slug,
      type: "workspace",
      childCount: tenantCount + directApiKeyCount,
      description: ws.description,
      parentId: ws.organizationId,
    });

    if (ws.organizationId) {
      edges.push({
        id: `${ws.organizationId}->${ws.id}`,
        source: ws.organizationId,
        target: ws.id,
      });
    }
  });

  // Add tenant nodes and edges
  props.tenants.forEach((tenant) => {
    const apiKeyCount = props.apiKeys.filter(
      (k) => k.workspaceId === tenant.workspaceId,
    ).length;
    nodes.push({
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      type: "tenant",
      childCount: apiKeyCount,
      description: tenant.description,
      parentId: tenant.workspaceId,
    });

    if (tenant.workspaceId) {
      edges.push({
        id: `${tenant.workspaceId}->${tenant.id}`,
        source: tenant.workspaceId,
        target: tenant.id,
      });
    }
  });

  // Add API Key nodes and edges
  props.apiKeys.forEach((apiKey) => {
    // Find the tenant that belongs to the same workspace as this API key
    const parentTenant = props.tenants.find(
      (t) => t.workspaceId === apiKey.workspaceId,
    );
    // Fallback: connect directly to workspace if no tenant exists for that workspace
    const parentWorkspace =
      !parentTenant && apiKey.workspaceId
        ? props.workspaces.find((w) => w.id === apiKey.workspaceId)
        : undefined;
    // Second fallback: connect to organization if no workspace found
    const parentOrg =
      !parentTenant && !parentWorkspace && apiKey.organizationId
        ? props.organizations.find((o) => o.id === apiKey.organizationId)
        : undefined;

    const parentId = parentTenant?.id ?? parentWorkspace?.id ?? parentOrg?.id;

    // Build full hierarchy location path
    const effectiveWorkspace = parentTenant
      ? props.workspaces.find((w) => w.id === parentTenant.workspaceId)
      : parentWorkspace;
    const effectiveOrg = effectiveWorkspace
      ? props.organizations.find(
          (o) => o.id === effectiveWorkspace.organizationId,
        )
      : (parentOrg ??
        props.organizations.find((o) => o.id === apiKey.organizationId));
    const effectiveRegion = effectiveOrg
      ? props.regions.find((r) => r.id === effectiveOrg.regionId)
      : undefined;

    const pathParts: string[] = [];
    if (effectiveRegion)
      pathParts.push(effectiveRegion.code || effectiveRegion.name);
    if (effectiveOrg) pathParts.push(effectiveOrg.slug || effectiveOrg.name);
    if (effectiveWorkspace)
      pathParts.push(effectiveWorkspace.slug || effectiveWorkspace.name);
    if (parentTenant) pathParts.push(parentTenant.name);
    const locationPath = pathParts.join(" › ");

    nodes.push({
      id: apiKey.id,
      name: apiKey.name,
      type: "apikey",
      childCount: 0,
      description: apiKey.description,
      parentId,
      keyHint: apiKey.keyHint,
      locationPath: locationPath || undefined,
    });

    if (parentId) {
      edges.push({
        id: `${parentId}->${apiKey.id}`,
        source: parentId,
        target: apiKey.id,
      });
    }
  });

  return { nodes, edges };
});

function getTypeLabel(type: TenancyNodeType): string {
  switch (type) {
    case "region":
      return t("settings.apiKeyGraph.type.region");
    case "organization":
      return t("settings.apiKeyGraph.type.organization");
    case "workspace":
      return t("settings.apiKeyGraph.type.workspace");
    case "tenant":
      return t("settings.apiKeyGraph.type.tenant");
    case "apikey":
      return t("settings.apiKeyGraph.type.apikey");
    default:
      return type;
  }
}

// Standardized node tooltip rows — same i18n keys/values the legacy graph showed.
function buildNodeRows(node: TenancyGraphNode): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [
    { label: t("settings.apiKeyGraph.rows.type"), value: getTypeLabel(node.type) },
  ];
  if (node.type === "region" && node.code)
    rows.push({ label: t("settings.apiKeyGraph.rows.code"), value: node.code });
  if (node.type !== "region" && node.type !== "apikey" && node.slug)
    rows.push({ label: t("settings.apiKeyGraph.rows.slug"), value: node.slug });
  if (node.type === "apikey" && node.keyHint)
    rows.push({ label: t("settings.apiKeyGraph.rows.keyHint"), value: `...${node.keyHint.slice(-8)}` });
  if (node.type === "apikey" && node.locationPath)
    rows.push({ label: t("settings.apiKeyGraph.rows.location"), value: node.locationPath });
  if (node.description)
    rows.push({ label: t("settings.apiKeyGraph.rows.description"), value: node.description });
  if (node.childCount > 0)
    rows.push({ label: t("settings.apiKeyGraph.rows.children"), value: String(node.childCount) });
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

const graphEdges = computed<NodeGraphEdge[]>(() =>
  graphData.value.edges.map((edge) => ({
    source: edge.source,
    target: edge.target,
  })),
);

const legend = computed<GraphLegendItem[]>(() => [
  { color: TYPE_COLOR.region, label: t("settings.apiKeyGraph.type.region") },
  { color: TYPE_COLOR.organization, label: t("settings.apiKeyGraph.type.organization") },
  { color: TYPE_COLOR.workspace, label: t("settings.apiKeyGraph.type.workspace") },
  { color: TYPE_COLOR.tenant, label: t("settings.apiKeyGraph.type.tenant") },
  { color: TYPE_COLOR.apikey, label: t("settings.apiKeyGraph.type.apikey") },
]);
</script>

<template>
  <TfoGraphNode
    :nodes="graphNodes"
    :edges="graphEdges"
    :legend="legend"
    :title="t('settings.apiKeyGraph.modal.title')"
    :subtitle="t('settings.apiKeyGraph.modal.subtitle')"
    icon="carbon:network-4"
    default-layout="layered"
  />
</template>
