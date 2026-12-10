/**
 * Service Intelligence API client — Phase 1 (Discover Services).
 *
 * Read-only. The backend endpoint delegates to the existing Service Map
 * topology query, so this client reuses the ServiceNode / ServiceTopology
 * types (and the mock topology) from @/api/service-map — no duplicate models.
 */

import { collectorClient } from "./collector";
import { config } from "@/config";
import { serviceMapApi } from "./service-map";
import type {
  ServiceNode,
  ServiceDependency,
  ServiceTopologySummary,
} from "./service-map";

export type {
  ServiceNode,
  ServiceDependency,
  ServiceMetricsSummary,
  ServiceTopology,
  ServiceTopologySummary,
  ServiceStatus,
  ServiceType,
} from "./service-map";

// ==================== ENDPOINTS ====================

export const SERVICE_INTELLIGENCE_ENDPOINTS = {
  // Delegates to GetServiceTopologyQuery on the backend → { services, summary }
  SERVICES: "/api/v2/monitoring/service-intelligence/services",
  // Phase 2 — Resources of a service (delegates to GetServiceApplicationsQuery
  // + GetServiceApplicationTrendsQuery) → { service, stat, resources, trends }
  SERVICE_RESOURCES: (id: string) =>
    `/api/v2/monitoring/service-intelligence/services/${encodeURIComponent(id)}/resources`,
  // Phase 3 — RED/USE of a service (delegates to GetServiceTraceMetricsQuery
  // + GetServiceApplicationTrendsQuery) → { service, red, timeSeries, topEndpoints, use }
  SERVICE_RED_USE: (id: string) =>
    `/api/v2/monitoring/service-intelligence/services/${encodeURIComponent(id)}/red-use`,
  // Phase 4 — Correlation (trace ↔ log ↔ node-graph). Delegates to
  // GetServiceTopologyQuery + GetTraceDependenciesQuery + QueryLogsQuery →
  // { service, graph: { nodes, edges }, logs, stat }
  SERVICE_CORRELATIONS: (id: string) =>
    `/api/v2/monitoring/service-intelligence/services/${encodeURIComponent(id)}/correlations`,
  // Phase 5 — Network correlation. Delegates to GetServiceTopologyQuery
  // (namespace resolve) + GetNetworkMapQuery (namespace-scoped NWM map) →
  // { service, graph: { nodes, edges }, flows, stat }
  SERVICE_NETWORK: (id: string) =>
    `/api/v2/monitoring/service-intelligence/services/${encodeURIComponent(id)}/network`,
  // Phase 6 — Backends (DB / Cache / Queue). Delegates to
  // GetServiceTopologyQuery (resolve) + GetTraceDependenciesQuery (edges typed
  // database/cache/queue) → { service, backends, stat }
  SERVICE_BACKENDS: (id: string) =>
    `/api/v2/monitoring/service-intelligence/services/${encodeURIComponent(id)}/backends`,
} as const;

// ==================== TYPES ====================

export interface ServiceIntelligenceResult {
  services: ServiceNode[];
  summary: ServiceTopologySummary;
}

/** A single resource row (per-service pod aggregate) — real fields, null when absent. */
export interface ServiceResourceRow {
  id: string;
  name: string;
  namespace: string;
  type: string;
  status: "healthy" | "degraded" | "unhealthy" | "unknown";
  node?: string | null;
  instances: { ready: number; total: number };
  restarts: number;
  cpu: { usageMilli: number | null };
  memory: { usageMi: number | null };
  disk: { usedMi: number | null };
  network: { ioBytesPerSec: number | null };
}

/** [tsMs, value][] time-series (empty when no real data). */
export type ResourceTrendSeries = [number, number][];

export interface ServiceResourceTrends {
  cpu: ResourceTrendSeries; // milliCores
  memory: ResourceTrendSeries; // Mi
  disk: ResourceTrendSeries; // Mi
  network: ResourceTrendSeries; // bytes/sec
}

export interface ServiceResourceStat {
  podsReady: number;
  podsTotal: number;
  cpuUsedMilli: number | null;
  memUsedMi: number | null;
  restarts: number;
}

export interface ServiceResourcesResult {
  service: { id: string; name: string | null; namespace: string | null };
  stat: ServiceResourceStat;
  resources: ServiceResourceRow[];
  trends: ServiceResourceTrends;
}

export interface FetchResourcesParams {
  name?: string;
  namespace?: string;
  from?: string;
  to?: string;
}

// ── Phase 3 — RED/USE realtime ──────────────────────────────────────────────

/** RED summary — every value real, null when trace/RED data is absent. */
export interface ServiceRedSummary {
  available: boolean;
  requestRate: number | null; // req/s
  errorRate: number | null; // %
  p50: number | null; // ms
  p99: number | null; // ms
}

/** RED time-series (empty when no trace data). */
export interface ServiceRedTimeSeries {
  latency: ResourceTrendSeries; // avg latency (ms)
  requestRate: ResourceTrendSeries; // req/min
  errorRate: ResourceTrendSeries; // %
}

/** A single top endpoint (trace span_name breakdown). */
export interface ServiceTopEndpoint {
  path: string;
  method: string;
  requestRate: number;
  errorRate: number;
  avgLatency: number;
  p50Latency: number;
  p95Latency: number;
  p99Latency: number;
}

export interface ServiceRedUseResult {
  service: { id: string; name: string | null; namespace: string | null };
  red: ServiceRedSummary;
  timeSeries: ServiceRedTimeSeries;
  topEndpoints: ServiceTopEndpoint[];
  use: ServiceResourceTrends;
}

export interface FetchRedUseParams {
  name?: string;
  namespace?: string;
  from?: string;
  to?: string;
}

// ── Phase 4 — Correlation (trace ↔ log ↔ node-graph) ────────────────────────

/** A single correlated log row (subset of the backend LogEntry — real fields). */
export interface ServiceCorrelatedLog {
  timestamp: string | null;
  severityText: string;
  severityNumber: number;
  serviceName: string;
  message: string;
  traceId: string | null;
  spanId: string | null;
}

/** The trace-discovered service subgraph around the selected service. */
export interface ServiceCorrelationGraph {
  nodes: ServiceNode[];
  edges: ServiceDependency[];
}

/** Correlation stat rollup — real counts, 0 when absent. */
export interface ServiceCorrelationStat {
  traceDependencies: number;
  errorLogs: number;
  totalLogs: number;
  correlatedServices: number;
}

export interface ServiceCorrelationsResult {
  service: { id: string; name: string | null; namespace: string | null };
  graph: ServiceCorrelationGraph;
  logs: ServiceCorrelatedLog[];
  stat: ServiceCorrelationStat;
}

export interface FetchCorrelationsParams {
  name?: string;
  namespace?: string;
  from?: string;
  to?: string;
}

// ── Phase 5 — Network correlation ───────────────────────────────────────────

/** The namespace-scoped network subgraph (ServiceNodeGraph-compatible). */
export interface ServiceNetworkGraph {
  nodes: ServiceNode[];
  edges: ServiceDependency[];
}

/** A single network flow row — real NWM connection fields, null when absent. */
export interface ServiceNetworkFlow {
  id: string;
  source: string;
  target: string;
  protocol: string;
  type: string;
  status: string;
  bandwidth: number | null; // bytes/sec
  latency: number | null; // ms
  packetLoss: number | null; // %
}

/** Network stat rollup — real counts, null/0 when absent. */
export interface ServiceNetworkStat {
  connectedNodes: number;
  ingressBytesPerSec: number | null;
  egressBytesPerSec: number | null;
  activeFlows: number;
}

export interface ServiceNetworkResult {
  service: { id: string; name: string | null; namespace: string | null };
  graph: ServiceNetworkGraph;
  flows: ServiceNetworkFlow[];
  stat: ServiceNetworkStat;
}

export interface FetchNetworkParams {
  name?: string;
  namespace?: string;
  from?: string;
  to?: string;
}

// ── Phase 6 — Backends (DB / Cache / Queue) ─────────────────────────────────

export type ServiceBackendKind = "database" | "cache" | "queue";
export type ServiceBackendHealth =
  | "healthy"
  | "degraded"
  | "unhealthy"
  | "unknown";

/** A single backing store the service depends on — trace-derived, null when absent. */
export interface ServiceBackend {
  id: string;
  name: string;
  kind: ServiceBackendKind;
  engine: string | null;
  protocol: string | null;
  requestRate: number | null; // req/min
  latency: number | null; // ms (trace-derived avg)
  errorRate: number | null; // %
  health: ServiceBackendHealth;
  /** Resolved monitored-instance id when a real match exists, else null ("—"). */
  instanceId: string | null;
  instanceModule: string | null;
}

/** Backends stat rollup — real counts, 0 when absent. */
export interface ServiceBackendStat {
  databases: number;
  caches: number;
  queues: number;
  unhealthy: number;
}

export interface ServiceBackendsResult {
  service: { id: string; name: string | null; namespace: string | null };
  backends: ServiceBackend[];
  stat: ServiceBackendStat;
}

export interface FetchBackendsParams {
  name?: string;
  namespace?: string;
  from?: string;
  to?: string;
}

const EMPTY_BACKEND_STAT: ServiceBackendStat = {
  databases: 0,
  caches: 0,
  queues: 0,
  unhealthy: 0,
};

const EMPTY_NETWORK_STAT: ServiceNetworkStat = {
  connectedNodes: 0,
  ingressBytesPerSec: null,
  egressBytesPerSec: null,
  activeFlows: 0,
};

const EMPTY_NETWORK_GRAPH: ServiceNetworkGraph = {
  nodes: [],
  edges: [],
};

const EMPTY_CORRELATION_STAT: ServiceCorrelationStat = {
  traceDependencies: 0,
  errorLogs: 0,
  totalLogs: 0,
  correlatedServices: 0,
};

const EMPTY_CORRELATION_GRAPH: ServiceCorrelationGraph = {
  nodes: [],
  edges: [],
};

const EMPTY_RED: ServiceRedSummary = {
  available: false,
  requestRate: null,
  errorRate: null,
  p50: null,
  p99: null,
};

const EMPTY_RED_TIMESERIES: ServiceRedTimeSeries = {
  latency: [],
  requestRate: [],
  errorRate: [],
};

const EMPTY_TRENDS: ServiceResourceTrends = {
  cpu: [],
  memory: [],
  disk: [],
  network: [],
};

const EMPTY_SUMMARY: ServiceTopologySummary = {
  totalServices: 0,
  healthyServices: 0,
  degradedServices: 0,
  unhealthyServices: 0,
  totalDependencies: 0,
  criticalPathDependencies: 0,
  avgRequestRate: 0,
  avgErrorRate: 0,
  avgLatency: 0,
};

/**
 * Mock USE resources + trends for a service (mock mode only). TFO/TDID has no
 * live k8s pod data in mock, so this generates realistic, service-stable
 * CPU / Memory / Disk / Network series + per-pod rows so the detail panel
 * renders populated charts and stat cards instead of a blank "no metrics"
 * state. Deterministic per service id so a service looks consistent across
 * opens; points span the requested [from, to] window.
 */
function mockServiceResources(
  id: string,
  params: FetchResourcesParams,
): ServiceResourcesResult {
  const now = Date.now();
  const toMs = params.to ? Date.parse(params.to) : now;
  const fromMs = params.from ? Date.parse(params.from) : toMs - 3_600_000;
  const end = Number.isFinite(toMs) ? toMs : now;
  const start = Number.isFinite(fromMs) ? fromMs : end - 3_600_000;
  const span = Math.max(60_000, end - start);

  let seed = 0;
  for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  const N = 30;
  const series = (base: number, amp: number): [number, number][] =>
    Array.from({ length: N }, (_, i) => {
      const ts = start + (span * i) / (N - 1);
      const wave = Math.sin(i / 3 + (seed % 7));
      const v = Math.max(0, base + wave * amp * 0.4 + (rand() - 0.5) * amp);
      return [Math.round(ts), Math.round(v * 100) / 100];
    });

  const cpu = series(180, 120); // milliCores
  const memory = series(820, 300); // Mi
  const disk = series(360, 140); // Mi
  const network = series(1_800_000, 1_200_000); // bytes/sec
  const last = (s: [number, number][]) => s[s.length - 1]?.[1] ?? 0;
  const podsTotal = 3 + (seed % 3); // 3–5

  const resources: ServiceResourceRow[] = Array.from(
    { length: podsTotal },
    (_, i) => ({
      id: `${id}-pod-${i}`,
      name: `${params.name ?? "service"}-${1000 + (seed % 9000)}-${String.fromCharCode(97 + i)}${i}`,
      namespace: params.namespace ?? "telemetryflow",
      type: "pod",
      status: "healthy",
      node: `tdid-node-${1 + (seed % 4)}`,
      instances: { ready: 1, total: 1 },
      restarts: i === 0 && seed % 4 === 0 ? 1 : 0,
      cpu: { usageMilli: Math.max(0, Math.round(last(cpu) / podsTotal + (rand() - 0.5) * 40)) },
      memory: { usageMi: Math.max(0, Math.round(last(memory) / podsTotal + (rand() - 0.5) * 100)) },
      disk: { usedMi: Math.max(0, Math.round(last(disk) / podsTotal + (rand() - 0.5) * 50)) },
      network: { ioBytesPerSec: Math.max(0, Math.round(last(network) / podsTotal)) },
    }),
  );

  return {
    service: { id, name: params.name ?? null, namespace: params.namespace ?? null },
    stat: {
      podsReady: podsTotal,
      podsTotal,
      cpuUsedMilli: Math.round(last(cpu)),
      memUsedMi: Math.round(last(memory)),
      restarts: resources.reduce((n, r) => n + r.restarts, 0),
    },
    resources,
    trends: { cpu, memory, disk, network },
  };
}

/**
 * Mock RED/USE for a service (mock mode only). Generates realistic trace-derived
 * RED (rate/errors/latency) time-series + top endpoints and reuses
 * mockServiceResources for the USE trends, so the SLO/SLA detail panel renders
 * populated Latency / Request Rate / Error Rate / CPU charts instead of blank.
 * Deterministic per service id.
 */
function mockServiceRedUse(
  id: string,
  params: FetchRedUseParams,
): ServiceRedUseResult {
  const resources = mockServiceResources(id, {
    name: params.name,
    namespace: params.namespace,
    from: params.from,
    to: params.to,
  });

  const now = Date.now();
  const toMs = params.to ? Date.parse(params.to) : now;
  const fromMs = params.from ? Date.parse(params.from) : toMs - 3_600_000;
  const end = Number.isFinite(toMs) ? toMs : now;
  const start = Number.isFinite(fromMs) ? fromMs : end - 3_600_000;
  const span = Math.max(60_000, end - start);

  let seed = 7;
  for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  const N = 30;
  const series = (base: number, amp: number, floor = 0): [number, number][] =>
    Array.from({ length: N }, (_, i) => {
      const ts = start + (span * i) / (N - 1);
      const v = Math.max(floor, base + Math.sin(i / 4 + (seed % 5)) * amp * 0.4 + (rand() - 0.5) * amp);
      return [Math.round(ts), Math.round(v * 100) / 100];
    });

  const latency = series(120, 90, 1); // avg latency ms
  const requestRate = series(14000, 6000, 0); // req/min
  const errorRate = series(0.4, 0.6, 0); // %
  const last = (s: [number, number][]) => s[s.length - 1]?.[1] ?? 0;
  const reqPerMin = last(requestRate);
  const avgLatency = last(latency);

  return {
    service: { id, name: params.name ?? null, namespace: params.namespace ?? null },
    red: {
      available: true,
      requestRate: Math.round((reqPerMin / 60) * 100) / 100, // req/s
      errorRate: Math.round(last(errorRate) * 100) / 100,
      p50: Math.round(avgLatency * 0.6 * 100) / 100,
      p99: Math.round(avgLatency * 3.2 * 100) / 100,
    },
    timeSeries: { latency, requestRate, errorRate },
    topEndpoints: [
      { path: "/api/v2/query", method: "POST", requestRate: Math.round(reqPerMin * 0.4), errorRate: 0.3, avgLatency: 80, p50Latency: 60, p95Latency: 180, p99Latency: 260 },
      { path: "/api/v2/ingest", method: "POST", requestRate: Math.round(reqPerMin * 0.35), errorRate: 0.1, avgLatency: 40, p50Latency: 30, p95Latency: 90, p99Latency: 140 },
      { path: "/healthz", method: "GET", requestRate: Math.round(reqPerMin * 0.25), errorRate: 0, avgLatency: 5, p50Latency: 4, p95Latency: 9, p99Latency: 14 },
    ],
    use: resources.trends,
  };
}

// ==================== API CLIENT ====================

export const serviceIntelligenceApi = {
  /**
   * Discover services (trace-first) with a summary rollup.
   * Returns { services, summary }.
   */
  async getServices(): Promise<ServiceIntelligenceResult> {
    if (config.useMock) {
      const topology = await serviceMapApi.getTopology();
      return {
        services: topology?.services ?? [],
        summary: topology?.summary ?? EMPTY_SUMMARY,
      };
    }

    const response = await collectorClient.get<ServiceIntelligenceResult>(
      SERVICE_INTELLIGENCE_ENDPOINTS.SERVICES,
    );
    // Backend may return raw data or ApiResponse-wrapped; handle both.
    const data = ((response as any).data ?? response) as ServiceIntelligenceResult;
    return {
      services: data?.services ?? [],
      summary: data?.summary ?? EMPTY_SUMMARY,
    };
  },

  /**
   * Resources of a service (Phase 2) — real per-pod cpu/mem/disk/net + USE
   * trends. Returns { service, stat, resources, trends }. In mock mode the
   * platform has no k8s pod data, so an empty (never fabricated) result is
   * returned.
   */
  async getServiceResources(
    id: string,
    params: FetchResourcesParams = {},
  ): Promise<ServiceResourcesResult> {
    const emptyResult: ServiceResourcesResult = {
      service: { id, name: params.name ?? null, namespace: params.namespace ?? null },
      stat: { podsReady: 0, podsTotal: 0, cpuUsedMilli: null, memUsedMi: null, restarts: 0 },
      resources: [],
      trends: EMPTY_TRENDS,
    };

    if (config.useMock) return mockServiceResources(id, params);

    const response = await collectorClient.get<ServiceResourcesResult>(
      SERVICE_INTELLIGENCE_ENDPOINTS.SERVICE_RESOURCES(id),
      { params },
    );
    const data = ((response as any).data ?? response) as ServiceResourcesResult;
    return {
      service: data?.service ?? emptyResult.service,
      stat: data?.stat ?? emptyResult.stat,
      resources: data?.resources ?? [],
      trends: data?.trends ?? EMPTY_TRENDS,
    };
  },

  /**
   * RED/USE of a service (Phase 3) — trace-derived RED (rate/errors/latency +
   * top endpoints) plus USE trends. Returns
   * { service, red, timeSeries, topEndpoints, use }. When traces / the
   * SERVICEMAP_RED_FROM_TRACES flag are absent the RED fields are null (never
   * fabricated). In mock mode the platform has no trace data → empty result.
   */
  async getServiceRedUse(
    id: string,
    params: FetchRedUseParams = {},
  ): Promise<ServiceRedUseResult> {
    const emptyResult: ServiceRedUseResult = {
      service: { id, name: params.name ?? null, namespace: params.namespace ?? null },
      red: { ...EMPTY_RED },
      timeSeries: { ...EMPTY_RED_TIMESERIES },
      topEndpoints: [],
      use: EMPTY_TRENDS,
    };

    if (config.useMock) return mockServiceRedUse(id, params);

    const response = await collectorClient.get<ServiceRedUseResult>(
      SERVICE_INTELLIGENCE_ENDPOINTS.SERVICE_RED_USE(id),
      { params },
    );
    const data = ((response as any).data ?? response) as ServiceRedUseResult;
    return {
      service: data?.service ?? emptyResult.service,
      red: data?.red ?? { ...EMPTY_RED },
      timeSeries: data?.timeSeries ?? { ...EMPTY_RED_TIMESERIES },
      topEndpoints: data?.topEndpoints ?? [],
      use: data?.use ?? EMPTY_TRENDS,
    };
  },

  /**
   * Correlation of a service (Phase 4) — the trace-discovered service subgraph
   * (nodes/edges) correlated with the service's recent + error logs. Returns
   * { service, graph, logs, stat }. When traces / logs are absent the graph and
   * logs are empty and the stat counts are 0 (never fabricated). In mock mode
   * the platform has no trace/log data → empty result.
   */
  async getServiceCorrelations(
    id: string,
    params: FetchCorrelationsParams = {},
  ): Promise<ServiceCorrelationsResult> {
    const emptyResult: ServiceCorrelationsResult = {
      service: { id, name: params.name ?? null, namespace: params.namespace ?? null },
      graph: { nodes: [], edges: [] },
      logs: [],
      stat: { ...EMPTY_CORRELATION_STAT },
    };

    if (config.useMock) return emptyResult;

    const response = await collectorClient.get<ServiceCorrelationsResult>(
      SERVICE_INTELLIGENCE_ENDPOINTS.SERVICE_CORRELATIONS(id),
      { params },
    );
    const data = ((response as any).data ?? response) as ServiceCorrelationsResult;
    return {
      service: data?.service ?? emptyResult.service,
      graph: data?.graph ?? { ...EMPTY_CORRELATION_GRAPH },
      logs: data?.logs ?? [],
      stat: data?.stat ?? { ...EMPTY_CORRELATION_STAT },
    };
  },

  /**
   * Network correlation of a service (Phase 5) — the namespace-scoped Network
   * Monitoring subgraph (nodes/edges) plus its flows and a 4-value stat rollup.
   * Returns { service, graph, flows, stat }. A service maps to network data by
   * NAMESPACE only; when the service has no namespace or the namespace has no
   * NWM nodes, the graph and flows are empty and the stat counts are 0/null
   * (never fabricated). In mock mode the platform has no NWM data → empty.
   */
  async getServiceNetwork(
    id: string,
    params: FetchNetworkParams = {},
  ): Promise<ServiceNetworkResult> {
    const emptyResult: ServiceNetworkResult = {
      service: { id, name: params.name ?? null, namespace: params.namespace ?? null },
      graph: { nodes: [], edges: [] },
      flows: [],
      stat: { ...EMPTY_NETWORK_STAT },
    };

    if (config.useMock) return emptyResult;

    const response = await collectorClient.get<ServiceNetworkResult>(
      SERVICE_INTELLIGENCE_ENDPOINTS.SERVICE_NETWORK(id),
      { params },
    );
    const data = ((response as any).data ?? response) as ServiceNetworkResult;
    return {
      service: data?.service ?? emptyResult.service,
      graph: data?.graph ?? { ...EMPTY_NETWORK_GRAPH },
      flows: data?.flows ?? [],
      stat: data?.stat ?? { ...EMPTY_NETWORK_STAT },
    };
  },

  /**
   * Backends of a service (Phase 6) — the database/cache/queue backing stores
   * the service depends on (trace-derived) plus their health and a 4-value stat
   * rollup. Returns { service, backends, stat }. Backing stores come from the
   * service's trace dependency edges typed database/cache/queue; deep-monitoring
   * instance columns are null ("—") unless a real instance match exists (never
   * fabricated). When the service has no such dependency the list is empty and
   * the stat counts are 0. In mock mode the platform has no trace data → empty.
   */
  async getServiceBackends(
    id: string,
    params: FetchBackendsParams = {},
  ): Promise<ServiceBackendsResult> {
    const emptyResult: ServiceBackendsResult = {
      service: { id, name: params.name ?? null, namespace: params.namespace ?? null },
      backends: [],
      stat: { ...EMPTY_BACKEND_STAT },
    };

    if (config.useMock) return emptyResult;

    const response = await collectorClient.get<ServiceBackendsResult>(
      SERVICE_INTELLIGENCE_ENDPOINTS.SERVICE_BACKENDS(id),
      { params },
    );
    const data = ((response as any).data ?? response) as ServiceBackendsResult;
    return {
      service: data?.service ?? emptyResult.service,
      backends: data?.backends ?? [],
      stat: data?.stat ?? { ...EMPTY_BACKEND_STAT },
    };
  },
};
