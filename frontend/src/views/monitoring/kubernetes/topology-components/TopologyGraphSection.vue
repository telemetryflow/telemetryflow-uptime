<script setup lang="ts">
// TopologyGraphSection — the topology canvas. Uses the CANONICAL shared
// TfoGraphNode (APM-TRACES standard: Layered/Force/Grid tab rails + canvas,
// top-right zoom, bottom-left legend, expand popup, free node dragging),
// wrapped in ONE TfoSectionCard (chart grouping rule). Node health → node
// status color; policyEffect → edge color (via the util scale) when the toggle
// is on. Node click bubbles up to open the detail drawer.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoSectionCard,
  TfoGraphNode,
  TfoBadge,
  type NodeGraphNode,
  type NodeGraphEdge,
} from "@/platform";
import type {
  TopologyNode,
  TopologyEdge,
  TopologyViewMode,
} from "@/api/kubernetes-topology";

const props = defineProps<{
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  viewMode: TopologyViewMode;
  showPolicyEffect: boolean;
  loading: boolean;
}>();

const emit = defineEmits<{ "node-click": [node: TopologyNode] }>();

const { t } = useI18n();

// Topology health → node-graph status (drives the node color + legend).
function toNodeStatus(
  s: string,
): "online" | "degraded" | "offline" | "unknown" {
  if (s === "healthy") return "online";
  if (s === "degraded") return "degraded";
  if (s === "unhealthy") return "offline";
  return "unknown";
}

// NetworkPolicy verdict → utilization bucket so the shared renderer colors the
// edge: allowed → green, unprotected → amber, blocked → red.
function policyToUtil(effect?: string): number | undefined {
  if (effect === "blocked") return 95;
  if (effect === "unprotected") return 80;
  if (effect === "allowed") return 30;
  return undefined;
}

// Health → value color for the tooltip row (matches the node/legend palette).
const HEALTH_COLOR: Record<string, string> = {
  healthy: "#22c55e",
  degraded: "#f59e0b",
  unhealthy: "#ef4444",
  unknown: "#94a3b8",
};

// Pick the most meaningful app label (Coroot-style) from a node's labels map.
function appLabel(labels: Record<string, unknown>): string | undefined {
  const keys = ["app.kubernetes.io/name", "app", "k8s-app", "app.kubernetes.io/instance"];
  for (const k of keys) {
    const v = labels[k];
    if (typeof v === "string" && v) return v;
  }
  return undefined;
}

// Build the hostmap-style tooltip rows from the REAL node data the snapshot
// carries (labels / uid / pod phase) — no fabricated metrics.
function nodeMeta(n: TopologyNode) {
  const data = (n.data ?? {}) as Record<string, unknown>;
  const labels = (data.labels ?? {}) as Record<string, unknown>;
  const rows: { label: string; value: string; color?: string }[] = [
    { label: t("monitoring.kubernetes.topology.id"), value: n.id },
    { label: t("monitoring.kubernetes.topology.kind"), value: n.kind },
    { label: t("monitoring.kubernetes.topology.namespace"), value: n.namespace || "—" },
    {
      label: t("monitoring.kubernetes.topology.health"),
      value: n.status,
      color: HEALTH_COLOR[n.status] ?? HEALTH_COLOR.unknown,
    },
  ];
  const app = appLabel(labels);
  if (app) rows.push({ label: t("monitoring.kubernetes.topology.app"), value: app });
  if (typeof data.phase === "string" && data.phase)
    rows.push({ label: t("monitoring.kubernetes.topology.phase"), value: data.phase });
  // Pod health rollup (Coroot/hostmap-style): "healthy/total" colored by the
  // worst pod state. Present on workloads/services that front pods.
  const ps = data.podSummary as
    | { total?: number; healthy?: number; degraded?: number; unhealthy?: number }
    | undefined;
  if (ps && typeof ps.total === "number" && ps.total > 0) {
    const healthy = ps.healthy ?? 0;
    const worst =
      (ps.unhealthy ?? 0) > 0
        ? HEALTH_COLOR.unhealthy
        : (ps.degraded ?? 0) > 0
          ? HEALTH_COLOR.degraded
          : HEALTH_COLOR.healthy;
    rows.push({
      label: t("monitoring.kubernetes.topology.pods"),
      value: `${healthy}/${ps.total}`,
      color: worst,
    });
  }
  const labelCount = Object.keys(labels).length;
  if (labelCount)
    rows.push({ label: t("monitoring.kubernetes.topology.labels"), value: String(labelCount) });
  if (typeof data.uid === "string" && data.uid)
    rows.push({ label: t("monitoring.kubernetes.topology.uid"), value: data.uid });
  return rows;
}

const graphNodes = computed<NodeGraphNode[]>(() =>
  props.nodes.map((n) => ({
    id: n.id,
    label: n.name,
    kind: n.kind,
    status: toNodeStatus(n.status),
    meta: nodeMeta(n),
  })),
);

const graphEdges = computed<NodeGraphEdge[]>(() =>
  props.edges.map((e) => {
    // View/structure mode colors edges by the NetworkPolicy verdict (green /
    // amber / red) when the policy toggle is on, and lists the verdict in the
    // tooltip. Traffic mode leaves `utilization` unset so the renderer draws the
    // request-path edges in the neutral "flow" blue — visibly distinct from the
    // policy palette — because here the edge communicates the request PATH, not
    // a policy verdict. No fabricated throughput/bytes are attached.
    const isTraffic = props.viewMode === "traffic";
    return {
      source: e.source,
      target: e.target,
      utilization:
        !isTraffic && props.showPolicyEffect
          ? policyToUtil(e.policyEffect)
          : undefined,
      protocol: e.label ?? e.type,
      meta: [
        { label: t("monitoring.kubernetes.topology.type"), value: e.label ?? e.type },
        ...(!isTraffic && e.policyEffect
          ? [{ label: t("monitoring.kubernetes.topology.policyEffect"), value: e.policyEffect }]
          : []),
      ],
    };
  }),
);

function onNodeClick(n: NodeGraphNode): void {
  const node = props.nodes.find((x) => x.id === n.id);
  if (node) emit("node-click", node);
}
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.topology.graphTitle')"
    icon="carbon:network-4"
  >
    <template #actions>
      <TfoBadge variant="info">{{ nodes.length }}</TfoBadge>
    </template>

    <TfoGraphNode
      :nodes="graphNodes"
      :edges="graphEdges"
      :title="t('monitoring.kubernetes.topology.graphTitle')"
      icon="carbon:network-4"
      default-layout="force"
      :height="nodes.length ? 560 : 300"
      :loading="loading"
      :empty-text="t('monitoring.kubernetes.topology.emptyBody')"
      @node-click="onNodeClick"
    />
  </TfoSectionCard>
</template>
