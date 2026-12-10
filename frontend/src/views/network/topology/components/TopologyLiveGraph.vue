<script setup lang="ts">
// TopologyLiveGraph — renders the REAL network-map topology as the reusable
// point-to-point TfoNodeGraph (neural hostmap). No mock: on error or empty it
// shows the graph's empty state.
import { ref, computed, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import {
  TfoSectionCard,
  TfoGraphNode,
  TfoSegmentedControl,
  type TfoSegmentOption,
  type NodeGraphNode,
  type NodeGraphEdge,
  type NodeStatus,
  type TfoTooltipRow,
} from "@/platform";
import networkMapApi, {
  type NetworkNode,
  type NetworkConnection,
  type TopologyGraphNode,
  type TopologyGraphEdge,
} from "@/api/network-map";

const { t } = useI18n();
const router = useRouter();

type TopoSource = "live" | "l2l3";
const source = ref<TopoSource>("live");
const sourceOptions = computed<TfoSegmentOption[]>(() => [
  { value: "live", label: t("network.topology.liveGraph.source.live"), icon: "carbon:network-3" },
  { value: "l2l3", label: t("network.topology.liveGraph.source.l2l3"), icon: "carbon:router" },
]);

const loading = ref(true);
const rawNodes = ref<NetworkNode[]>([]);
const rawConns = ref<NetworkConnection[]>([]);
const l2l3Nodes = ref<TopologyGraphNode[]>([]);
const l2l3Edges = ref<TopologyGraphEdge[]>([]);

function mapStatus(s: string): NodeStatus {
  if (s === "healthy") return "online";
  if (s === "degraded" || s === "maintenance") return "degraded";
  if (s === "down") return "offline";
  return "unknown";
}

const liveGraphNodes = computed<NodeGraphNode[]>(() =>
  rawNodes.value.map((n) => {
    const rows: TfoTooltipRow[] = [
      { label: "IP", value: n.ipAddress || "—" },
      { label: "Hostname", value: n.hostname || "—" },
      { label: "Type", value: n.type },
      { label: "Status", value: n.status },
      { label: "Region", value: n.region || "—" },
    ];
    if (n.metrics) {
      rows.push(
        { label: "Latency", value: `${n.metrics.latency} ms` },
        { label: "Packet loss", value: `${n.metrics.packetLoss}%` },
        { label: "Connections", value: String(n.metrics.connections) },
      );
    }
    return {
      id: n.id,
      label: n.name,
      kind: n.type,
      status: mapStatus(n.status),
      health: n.metrics ? Math.max(0, 1 - (n.metrics.packetLoss ?? 0) / 100) : undefined,
      meta: rows,
    };
  }),
);

const liveGraphEdges = computed<NodeGraphEdge[]>(() =>
  rawConns.value.map((c) => {
    const util =
      c.bandwidth > 0 ? Math.min(100, (c.throughput / c.bandwidth) * 100) : undefined;
    const rows: TfoTooltipRow[] = [
      { label: "Protocol", value: c.protocol },
      { label: "Throughput", value: fmtbps(c.throughput) },
      { label: "Bandwidth", value: fmtbps(c.bandwidth) },
      ...(util != null ? [{ label: "Utilization", value: `${util.toFixed(0)}%` }] : []),
      { label: "Latency", value: `${c.latency} ms` },
      { label: "Packet loss", value: `${c.packetLoss}%` },
      { label: "Encrypted", value: c.encrypted ? "yes" : "no" },
    ];
    return {
      source: c.sourceNodeId,
      target: c.targetNodeId,
      throughputBps: c.throughput,
      utilization: util,
      latencyMs: c.latency,
      packetLoss: c.packetLoss,
      protocol: c.protocol,
      meta: rows,
    };
  }),
);

function fmtbps(bps: number): string {
  if (bps >= 1e9) return `${(bps / 1e9).toFixed(2)} Gbps`;
  if (bps >= 1e6) return `${(bps / 1e6).toFixed(1)} Mbps`;
  if (bps >= 1e3) return `${(bps / 1e3).toFixed(0)} Kbps`;
  return `${bps} bps`;
}

// ── L2/L3 (SNMP) graph — already graph-shaped from the NWM-native endpoint ──
function mapGraphStatus(s: string): NodeStatus {
  if (s === "healthy") return "online";
  if (s === "degraded") return "degraded";
  if (s === "down") return "offline";
  return "unknown";
}

const l2l3GraphNodes = computed<NodeGraphNode[]>(() =>
  l2l3Nodes.value.map((n) => ({
    id: n.id,
    label: n.label,
    kind: n.kind,
    status: mapGraphStatus(n.status),
    meta: (n.meta ?? []).map((m) => ({ label: m.label, value: m.value })),
  })),
);

const l2l3GraphEdges = computed<NodeGraphEdge[]>(() =>
  l2l3Edges.value.map((e) => ({
    source: e.source,
    target: e.target,
    utilization: e.utilization,
    throughputBps: e.linkSpeedBps,
    protocol: e.discovery,
    meta: (e.meta ?? []).map((m) => ({ label: m.label, value: m.value })),
  })),
);

const graphNodes = computed<NodeGraphNode[]>(() =>
  source.value === "l2l3" ? l2l3GraphNodes.value : liveGraphNodes.value,
);
const graphEdges = computed<NodeGraphEdge[]>(() =>
  source.value === "l2l3" ? l2l3GraphEdges.value : liveGraphEdges.value,
);

function onNodeClick(node: NodeGraphNode) {
  // pivot into the full network map for the clicked device
  router.push(`/monitoring/network-map?focus=${encodeURIComponent(node.id)}`);
}

async function loadLive() {
  loading.value = true;
  try {
    const topo = await networkMapApi.getTopology();
    rawNodes.value = topo.nodes ?? [];
    rawConns.value = topo.connections ?? [];
  } catch {
    // Real mode: no mock fallback — surface via the graph's empty state.
    rawNodes.value = [];
    rawConns.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadL2L3() {
  loading.value = true;
  try {
    const graph = await networkMapApi.getTopologyGraph();
    l2l3Nodes.value = graph.nodes ?? [];
    l2l3Edges.value = graph.edges ?? [];
  } catch {
    // Real mode: no mock fallback — surface via the graph's empty state.
    l2l3Nodes.value = [];
    l2l3Edges.value = [];
  } finally {
    loading.value = false;
  }
}

watch(source, (mode) => {
  if (mode === "l2l3") loadL2L3();
  else loadLive();
});

onMounted(loadLive);
</script>

<template>
  <TfoSectionCard
    :title="t('network.topology.liveGraph.title')"
    icon="carbon:network-3"
  >
    <template #actions>
      <TfoSegmentedControl
        v-model="source"
        :options="sourceOptions"
        size="small"
      />
    </template>
    <TfoGraphNode
      :nodes="graphNodes"
      :edges="graphEdges"
      :loading="loading"
      :title="t('network.topology.liveGraph.graphTitle')"
      icon="carbon:network-3"
      default-layout="force"
      :height="480"
      :empty-text="t('network.topology.liveGraph.empty')"
      @node-click="onNodeClick"
    />
  </TfoSectionCard>
</template>
