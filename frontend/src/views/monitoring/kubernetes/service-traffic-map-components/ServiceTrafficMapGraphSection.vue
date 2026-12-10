<script setup lang="ts">
/**
 * ServiceTrafficMapGraphSection — the actual east-west "map" for the Service
 * Traffic Map page. Until now the page only had a ranked bar + a table; a "Map"
 * with no map. This renders the real service→service graph from the SAME flow
 * rows: one node per service, one edge per flow, edge colour by the flow's error
 * rate, node colour by its worst touching flow. Reuses the standard TfoNodeGraph
 * (empty-text handles the no-data case), wrapped in exactly one TfoSectionCard.
 *
 * Every value is REAL (from the flow rows); no throughput/health is fabricated.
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

interface FlowRow {
  id: string;
  source: string;
  target: string;
  protocol: string;
  rps: number;
  errorRate: number;
  avgLatency: number;
  status: "healthy" | "degraded" | "down";
}

const props = defineProps<{ rows: FlowRow[]; loading: boolean }>();

const { t } = useI18n();

const STATUS_RANK: Record<FlowRow["status"], number> = {
  down: 3,
  degraded: 2,
  healthy: 1,
};
function toNodeStatus(
  s: FlowRow["status"],
): "online" | "degraded" | "offline" {
  return s === "down" ? "offline" : s === "degraded" ? "degraded" : "online";
}
// Error rate → utilization bucket so the shared renderer colours the edge:
// green (<1%), amber (1–5%), red (>=5%).
function errToUtil(errorRate: number): number {
  if (errorRate >= 5) return 95;
  if (errorRate >= 1) return 80;
  return 30;
}

const graphNodes = computed<NodeGraphNode[]>(() => {
  const agg = new Map<
    string,
    { worst: FlowRow["status"]; conns: number }
  >();
  const bump = (name: string, status: FlowRow["status"]) => {
    const cur = agg.get(name);
    if (!cur) {
      agg.set(name, { worst: status, conns: 1 });
    } else {
      cur.conns += 1;
      if (STATUS_RANK[status] > STATUS_RANK[cur.worst]) cur.worst = status;
    }
  };
  for (const r of props.rows) {
    bump(r.source, r.status);
    // Guard self-loops (service → itself): count the connection once, not twice.
    if (r.target !== r.source) bump(r.target, r.status);
  }
  return [...agg.entries()].map(([name, { worst, conns }]) => ({
    id: name,
    label: name,
    kind: "Service",
    status: toNodeStatus(worst),
    meta: [
      { label: t("monitoring.kubernetes.serviceTrafficMap.mapConnections"), value: String(conns) },
      { label: t("monitoring.kubernetes.shared.colStatus"), value: worst },
    ],
  }));
});

const graphEdges = computed<NodeGraphEdge[]>(() =>
  props.rows.map((r) => ({
    source: r.source,
    target: r.target,
    utilization: errToUtil(r.errorRate),
    protocol: r.protocol,
    meta: [
      { label: t("monitoring.kubernetes.serviceTrafficMap.colProtocol"), value: r.protocol || "—" },
      { label: t("monitoring.kubernetes.serviceTrafficMap.colRps"), value: `${r.rps}/s` },
      { label: t("monitoring.kubernetes.serviceTrafficMap.colErrorRate"), value: `${r.errorRate.toFixed(1)}%` },
      { label: t("monitoring.kubernetes.serviceTrafficMap.colLatency"), value: `${r.avgLatency} ms` },
    ],
  })),
);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.serviceTrafficMap.mapTitle')"
    icon="carbon:network-3"
  >
    <template #actions>
      <TfoBadge variant="info">
        {{ graphNodes.length }}
      </TfoBadge>
    </template>

    <TfoGraphNode
      :nodes="graphNodes"
      :edges="graphEdges"
      :title="t('monitoring.kubernetes.serviceTrafficMap.mapTitle')"
      icon="carbon:network-3"
      default-layout="force"
      :height="graphNodes.length ? 560 : 300"
      :loading="loading"
      :empty-text="t('monitoring.kubernetes.serviceTrafficMap.mapEmpty')"
    />
  </TfoSectionCard>
</template>
