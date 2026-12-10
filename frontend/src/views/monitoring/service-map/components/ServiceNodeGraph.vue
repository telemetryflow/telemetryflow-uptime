<script setup lang="ts">
/**
 * ServiceNodeGraph — the service dependency map rendered on the canonical
 * TfoGraphNode. Maps ServiceNode → status-coloured nodes and ServiceDependency
 * → health-coloured edges, then delegates the entire canvas (tab rails / zoom /
 * legend / tooltip / expand modal / pan / drag / fit) to TfoGraphNode.
 *
 * Public API is byte-identical to the previous hand-rolled canvas so the 4+
 * parents (service-map/index.vue, service-intelligence ×2, http-map) keep
 * working: props { services, dependencies } and emits { service-selected,
 * dependency-selected }.
 */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  TfoGraphNode,
  type NodeGraphNode,
  type NodeGraphEdge,
} from '@/platform';
import type { ServiceNode, ServiceDependency } from '@/api/service-map';

const props = defineProps<{
  services: ServiceNode[];
  dependencies: ServiceDependency[];
}>();

const emit = defineEmits<{
  "service-selected": [service: ServiceNode];
  "dependency-selected": [dependency: ServiceDependency];
}>();

const { t } = useI18n();

type GraphStatus = 'online' | 'degraded' | 'offline' | 'unknown';
type MetaRow = NonNullable<NodeGraphNode['meta']>[number];

const STATUS_HEX: Record<GraphStatus, string> = {
  online: '#22c55e',
  degraded: '#f59e0b',
  offline: '#ef4444',
  unknown: '#64748b',
};

const EM_DASH = '—';

function mapStatus(status: string): GraphStatus {
  switch (status) {
    case 'healthy':
      return 'online';
    case 'degraded':
      return 'degraded';
    case 'unhealthy':
      return 'offline';
    default:
      return 'unknown';
  }
}

function formatRate(rate: number): string {
  if (rate >= 10000) return `${(rate / 1000).toFixed(0)}k`;
  if (rate >= 1000) return `${(rate / 1000).toFixed(1)}k`;
  return `${rate}`;
}

function formatLatency(ms: number): string {
  if (ms < 1) return `${(ms * 1000).toFixed(0)}μs`;
  if (ms < 1000) return `${ms.toFixed(1)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

// Trace-derived metric formatter: "—" when genuinely absent (null/undefined,
// or 0 on an unknown-status node with no observed trace metrics).
function fmtOrDash(
  value: number | null | undefined,
  format: (n: number) => string,
  absentWhenZero = false,
): string {
  if (value === null || value === undefined) return EM_DASH;
  if (value === 0 && absentWhenZero) return EM_DASH;
  return format(value);
}

// Total request rate for the per-service "% of total" tooltip row.
const totalRequestRate = computed(() =>
  props.services.reduce((sum, s) => sum + s.metrics.requestRate, 0),
);

// Standardized node tooltip rows — ports the previous buildNodeRows logic and
// reuses the SAME monitoring.serviceMap.tooltip.* i18n keys.
function buildNodeRows(service: ServiceNode): MetaRow[] {
  const m = service.metrics;
  // Unknown-status nodes are catalog-only (no observed trace metrics) → zeros
  // are absent and render as "—", not fabricated 0 req/s / 0.00% / 0μs.
  const absent = service.status === 'unknown';
  const hasReqRate = !(m.requestRate === 0 && absent) && m.requestRate != null;
  const ratePct =
    totalRequestRate.value > 0
      ? ((m.requestRate / totalRequestRate.value) * 100).toFixed(1)
      : '0';
  const hasErrorRate = !(m.errorRate === 0 && absent) && m.errorRate != null;
  return [
    { label: t('monitoring.serviceMap.tooltip.type'), value: service.type },
    { label: t('monitoring.serviceMap.tooltip.status'), value: service.status, color: STATUS_HEX[mapStatus(service.status)] },
    { label: t('monitoring.serviceMap.tooltip.namespace'), value: service.namespace },
    {
      label: t('monitoring.serviceMap.tooltip.requestRatePctTotal'),
      value: hasReqRate ? `${formatRate(m.requestRate)} req/s (${ratePct}%)` : EM_DASH,
    },
    {
      label: t('monitoring.serviceMap.tooltip.errorRate'),
      value: fmtOrDash(m.errorRate, (v) => `${v.toFixed(2)}%`, absent),
      color: hasErrorRate && m.errorRate > 1 ? '#ef4444' : undefined,
    },
    { label: t('monitoring.serviceMap.tooltip.p99Latency'), value: fmtOrDash(m.p99Latency, formatLatency, absent) },
    { label: t('monitoring.serviceMap.tooltip.avgLatency'), value: fmtOrDash(m.avgLatency, formatLatency, absent) },
    { label: t('monitoring.serviceMap.tooltip.successRate'), value: fmtOrDash(m.successRate, (v) => `${v.toFixed(2)}%`, absent) },
    { label: t('monitoring.serviceMap.tooltip.instances'), value: String(service.instances) },
    // Saturation is always backend-0 (not trace-derived) → always "—".
    { label: t('monitoring.serviceMap.tooltip.saturation'), value: EM_DASH },
  ];
}

const graphNodes = computed<NodeGraphNode[]>(() =>
  props.services.map((s) => ({
    id: s.id,
    label: s.displayName || s.name,
    kind: s.type,
    status: mapStatus(s.status),
    meta: buildNodeRows(s),
  })),
);

// Only include edges where both endpoints are visible services (matches the
// previous nodeIds filter).
const graphEdges = computed<NodeGraphEdge[]>(() => {
  const ids = new Set(props.services.map((s) => s.id));
  return props.dependencies
    .filter((d) => ids.has(d.sourceServiceId) && ids.has(d.targetServiceId))
    .map((d) => ({
      source: d.sourceServiceId,
      target: d.targetServiceId,
      // Edge width / flow-dot density scaled from request rate.
      throughputBps: d.requestRate * 1e6,
      latencyMs: d.avgLatency,
      protocol: d.protocol,
      // Preserves the old edge health colouring: healthy=green, critical=amber,
      // unhealthy=red (utilizationColor: <70 green, 70-89 amber, ≥90 red).
      utilization: d.isHealthy ? (d.isCriticalPath ? 75 : 10) : 95,
      meta: [
        { label: t('monitoring.serviceMap.dependency.protocol'), value: d.protocol },
        { label: t('monitoring.serviceMap.dependency.requestRate'), value: `${formatRate(d.requestRate)} req/s` },
        { label: t('monitoring.serviceMap.tooltip.errorRate'), value: `${d.errorRate.toFixed(2)}%` },
        { label: t('monitoring.serviceMap.tooltip.avgLatency'), value: formatLatency(d.avgLatency) },
      ],
    }));
});

// Status legend reusing the OLD serviceMap legend keys.
const legend = computed(() => [
  { color: '#22c55e', label: t('monitoring.serviceMap.legend.healthy') },
  { color: '#f59e0b', label: t('monitoring.serviceMap.legend.degraded') },
  { color: '#ef4444', label: t('monitoring.serviceMap.legend.unhealthy') },
]);

function onNodeClick(node: NodeGraphNode): void {
  const service = props.services.find((s) => s.id === node.id);
  if (service) emit("service-selected", service);
}

function onEdgeClick(edge: NodeGraphEdge): void {
  const dep = props.dependencies.find(
    (d) => d.sourceServiceId === edge.source && d.targetServiceId === edge.target,
  );
  if (dep) emit("dependency-selected", dep);
}
</script>

<template>
  <TfoGraphNode
    :nodes="graphNodes"
    :edges="graphEdges"
    :title="t('monitoring.serviceMap.graph.dependencyGraph')"
    icon="carbon:flow"
    default-layout="layered"
    :legend="legend"
    :count-label="t('monitoring.serviceMap.servicesCountLabel')"
    @node-click="onNodeClick"
    @edge-click="onEdgeClick"
  />
</template>
