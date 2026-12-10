<script setup lang="ts">
/**
 * ResourceTopologyGraphSection — the actual topology for the Resource Topology
 * page. The page previously only had a table + two bar charts; "Resource
 * Topology" with no topology. This renders the real resource hierarchy as a
 * node graph: Cluster → Namespace → Workload, where each node carries its REAL
 * CPU/memory request footprint, pod count and health. Reuses the standard
 * TfoNodeGraph (empty-text handles the no-data/no-cluster case), wrapped in
 * exactly one TfoSectionCard.
 *
 * Nothing fabricated: every value comes from the resource rows; namespace and
 * cluster roll-ups are sums/worst-of the real workload rows under them.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoSectionCard,
  TfoGraphNode,
  TfoBadge,
  type NodeGraphNode,
  type NodeGraphEdge,
} from "@/platform";

interface ResourceRow {
  id: string;
  node: string; // workload name
  namespace: string;
  kind: string;
  status: "healthy" | "degraded" | "unhealthy";
  cpuRequests: number;
  memRequests: number;
  podCount: number;
  utilization: number;
}

const props = defineProps<{
  rows: ResourceRow[];
  clusterName?: string | null;
  loading: boolean;
}>();

const { t } = useI18n();

const STATUS_RANK: Record<ResourceRow["status"], number> = {
  unhealthy: 3,
  degraded: 2,
  healthy: 1,
};
function toNodeStatus(
  s: ResourceRow["status"],
): "online" | "degraded" | "offline" {
  return s === "unhealthy" ? "offline" : s === "degraded" ? "degraded" : "online";
}
function worstStatus(rows: ResourceRow[]): ResourceRow["status"] {
  return rows.reduce<ResourceRow["status"]>(
    (acc, r) => (STATUS_RANK[r.status] > STATUS_RANK[acc] ? r.status : acc),
    "healthy",
  );
}

const CLUSTER_ID = "__cluster__";

// De-duplicate workload rows by id so a duplicated backend row can never create
// two nodes/edges with the same id (TfoNodeGraph does not dedupe → stacked or
// missing nodes). Namespace grouping and roll-up totals use the deduped set too.
const dedupedRows = computed(() => {
  const seen = new Set<string>();
  return props.rows.filter((r) => {
    if (seen.has(r.id)) return false;
    seen.add(r.id);
    return true;
  });
});

const graphNodes = computed<NodeGraphNode[]>(() => {
  if (!dedupedRows.value.length) return [];
  const nodes: NodeGraphNode[] = [];

  // Group rows by namespace.
  const byNs = new Map<string, ResourceRow[]>();
  for (const r of dedupedRows.value) {
    const ns = r.namespace || "—";
    const list = byNs.get(ns);
    if (list) list.push(r);
    else byNs.set(ns, [r]);
  }

  // Cluster root — totals across everything.
  const totalCpu = dedupedRows.value.reduce((s, r) => s + (r.cpuRequests || 0), 0);
  const totalMem = dedupedRows.value.reduce((s, r) => s + (r.memRequests || 0), 0);
  const totalPods = dedupedRows.value.reduce((s, r) => s + (r.podCount || 0), 0);
  nodes.push({
    id: CLUSTER_ID,
    label: props.clusterName || t("monitoring.kubernetes.resourceTopology.clusterRoot"),
    kind: "Cluster",
    status: toNodeStatus(worstStatus(dedupedRows.value)),
    meta: [
      { label: t("monitoring.kubernetes.resourceTopology.colNode"), value: String(byNs.size) },
      { label: t("monitoring.kubernetes.resourceTopology.workloadCount"), value: String(dedupedRows.value.length) },
      { label: t("monitoring.kubernetes.resourceTopology.colCpuRequests"), value: `${Math.round(totalCpu)}m` },
      { label: t("monitoring.kubernetes.resourceTopology.colMemRequests"), value: `${Math.round(totalMem)} Mi` },
      { label: t("monitoring.kubernetes.resourceTopology.colPodCount"), value: String(totalPods) },
    ],
  });

  // Namespace nodes + workload leaves.
  for (const [ns, rows] of byNs) {
    const nsCpu = rows.reduce((s, r) => s + (r.cpuRequests || 0), 0);
    const nsMem = rows.reduce((s, r) => s + (r.memRequests || 0), 0);
    const nsPods = rows.reduce((s, r) => s + (r.podCount || 0), 0);
    nodes.push({
      id: `ns:${ns}`,
      label: ns,
      kind: "Namespace",
      status: toNodeStatus(worstStatus(rows)),
      meta: [
        { label: t("monitoring.kubernetes.resourceTopology.workloadCount"), value: String(rows.length) },
        { label: t("monitoring.kubernetes.resourceTopology.colCpuRequests"), value: `${Math.round(nsCpu)}m` },
        { label: t("monitoring.kubernetes.resourceTopology.colMemRequests"), value: `${Math.round(nsMem)} Mi` },
        { label: t("monitoring.kubernetes.resourceTopology.colPodCount"), value: String(nsPods) },
      ],
    });
    for (const r of rows) {
      nodes.push({
        id: `wl:${r.id}`,
        label: r.node,
        kind: r.kind || "Workload",
        status: toNodeStatus(r.status),
        meta: [
          { label: t("monitoring.kubernetes.resourceTopology.colNode"), value: r.kind || "—" },
          { label: t("monitoring.kubernetes.resourceTopology.colCpuRequests"), value: `${r.cpuRequests}m` },
          { label: t("monitoring.kubernetes.resourceTopology.colMemRequests"), value: `${r.memRequests} Mi` },
          { label: t("monitoring.kubernetes.resourceTopology.colPodCount"), value: String(r.podCount) },
          { label: t("monitoring.kubernetes.resourceTopology.colUtilization"), value: `${r.utilization}%` },
        ],
      });
    }
  }
  return nodes;
});

const graphEdges = computed<NodeGraphEdge[]>(() => {
  if (!dedupedRows.value.length) return [];
  const edges: NodeGraphEdge[] = [];
  const seenNs = new Set<string>();
  for (const r of dedupedRows.value) {
    const ns = r.namespace || "—";
    if (!seenNs.has(ns)) {
      seenNs.add(ns);
      edges.push({ source: CLUSTER_ID, target: `ns:${ns}` });
    }
    edges.push({ source: `ns:${ns}`, target: `wl:${r.id}` });
  }
  return edges;
});
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.resourceTopology.graphTitle')"
    icon="carbon:network-4"
  >
    <template #actions>
      <TfoBadge variant="info">
        {{ graphNodes.length }}
      </TfoBadge>
    </template>

    <TfoGraphNode
      :nodes="graphNodes"
      :edges="graphEdges"
      :title="t('monitoring.kubernetes.resourceTopology.graphTitle')"
      icon="carbon:network-4"
      default-layout="force"
      :height="graphNodes.length ? 560 : 300"
      :loading="loading"
      :empty-text="t('monitoring.kubernetes.resourceTopology.graphEmpty')"
    />
  </TfoSectionCard>
</template>
