<script setup lang="ts">
/**
 * NetworkNodeGraph — network topology rendered on the canonical TfoGraphNode.
 * Maps NetworkNode → status-coloured nodes and NetworkConnection → throughput /
 * latency edges, then delegates the entire canvas (tab rails / zoom / legend /
 * tooltip / expand modal / pan / drag / fit) to TfoGraphNode. The Service/Classic
 * style toggle is gone — TfoGraphNode's Layered/Force/Grid tab rails replace it.
 * Public props (nodes / connections) are unchanged so existing callers and the
 * graph registry keep working.
 */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  TfoGraphNode,
  type NodeGraphNode,
  type NodeGraphEdge,
} from '@/platform';
import type { NetworkNode, NetworkConnection } from '@/api/network-map';

const props = defineProps<{ nodes: NetworkNode[]; connections: NetworkConnection[] }>();

const { t } = useI18n();

type GraphStatus = 'online' | 'degraded' | 'offline' | 'unknown';
type MetaRow = NonNullable<NodeGraphNode['meta']>[number];

const STATUS_HEX: Record<GraphStatus, string> = {
  online: '#22c55e',
  degraded: '#f59e0b',
  offline: '#ef4444',
  unknown: '#64748b',
};

function mapStatus(status: string): GraphStatus {
  switch (status) {
    case 'healthy':
    case 'active':
      return 'online';
    case 'degraded':
      return 'degraded';
    case 'down':
      return 'offline';
    // maintenance | idle | unknown | anything else
    default:
      return 'unknown';
  }
}

const graphNodes = computed<NodeGraphNode[]>(() =>
  props.nodes.map((n) => {
    const status = mapStatus(n.status);
    const rows: MetaRow[] = [
      { label: t('monitoring.networkMap.tooltip.type'), value: n.type },
      { label: t('monitoring.networkMap.tooltip.status'), value: n.status, color: STATUS_HEX[status] },
      { label: t('monitoring.networkMap.tooltip.ipAddress'), value: n.ipAddress },
    ];
    if (n.metrics) {
      const m = n.metrics;
      rows.push(
        { label: t('monitoring.networkMap.tooltip.latency'), value: `${m.latency.toFixed(1)}ms` },
        { label: t('monitoring.networkMap.tooltip.packetLoss'), value: `${m.packetLoss}%` },
        { label: t('monitoring.networkMap.tooltip.connections'), value: String(m.connections) },
        { label: t('monitoring.networkMap.tooltip.cpuMemory'), value: `${m.cpuUsage}% / ${m.memoryUsage}%` },
        { label: t('monitoring.networkMap.legend.volumeSent'), value: m.networkOut.toLocaleString() },
        { label: t('monitoring.networkMap.legend.volumeReceived'), value: m.networkIn.toLocaleString() },
      );
    }
    return {
      id: n.id,
      label: n.name,
      kind: n.type,
      status,
      meta: rows,
    };
  }),
);

const graphEdges = computed<NodeGraphEdge[]>(() =>
  props.connections.map((c) => ({
    source: c.sourceNodeId,
    target: c.targetNodeId,
    throughputBps: c.throughput,
    latencyMs: c.latency,
    packetLoss: c.packetLoss,
    protocol: c.protocol,
    meta: [
      { label: t('monitoring.networkMap.view.protocol'), value: c.protocol },
      { label: t('monitoring.networkMap.port'), value: String(c.port) },
      { label: t('monitoring.networkMap.tooltip.latency'), value: `${c.latency.toFixed(1)}ms` },
      { label: t('monitoring.networkMap.tooltip.packetLoss'), value: `${c.packetLoss}%` },
    ],
  })),
);
</script>

<template>
  <TfoGraphNode
    :nodes="graphNodes"
    :edges="graphEdges"
    :title="t('monitoring.networkMap.networkTopology')"
    icon="carbon:network-3"
    default-layout="force"
    :count-label="t('monitoring.networkMap.nodesLabel')"
    :empty-text="t('monitoring.networkMap.noNodes')"
  />
</template>
