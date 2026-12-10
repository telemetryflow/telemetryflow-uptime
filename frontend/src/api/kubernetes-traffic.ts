// =============================================================================
// API — Kubernetes Traffic Analysis Explorer (Wave 1)
// Service-pair flows, L7 HTTP paths, DNS analytics, traffic drops + the active
// eBPF/mesh traffic source (Hubble / Caretta / Istio) detection.
// Real backend via iamClient; mock behind config.useMock.
// =============================================================================
import { iamClient } from "./iam";
import { config } from "@/config";

// ── Types ────────────────────────────────────────────────────────────────────
export interface TrafficSummary {
  totalFlows: number;
  requestRate: number; // req/s
  errorRate: number; // %
  droppedFlows: number;
  activeSource: string; // hubble | caretta | istio | none
  servicePairs: number;
  dnsQueries: number;
}

export interface TrafficTalker {
  workload: string;
  requestRate: number;
}

export interface TrafficOverview {
  summary: TrafficSummary;
  topTalkers: TrafficTalker[];
}

export interface TrafficSourceDetected {
  name: string;
  status: string; // active | degraded | installed
  version: string;
  native: boolean; // eBPF-native (kernel) vs sidecar
}

export interface TrafficSourceRecommendation {
  name: string;
  reason: string;
  installCommand: string;
}

export interface TrafficSources {
  cluster: string;
  active: string; // active source name, or "" / "none"
  detected: TrafficSourceDetected[];
  notDetected: { name: string }[];
  recommended: TrafficSourceRecommendation;
}

export interface TrafficFlow {
  srcWorkload: string;
  srcNamespace: string;
  dstWorkload: string;
  dstNamespace: string;
  protocol: string; // TCP | UDP
  l7Protocol: string; // HTTP | gRPC | DNS | Kafka | ...
  requestRate: number; // req/s
  errorRate: number; // %
  bytesSent: number;
  bytesRecv: number;
  avgLatencyMs: number;
}

export interface TrafficFlowsResponse {
  items: TrafficFlow[];
  total: number;
}

export interface TrafficPath {
  httpMethod: string;
  httpPath: string;
  count: number;
  avgLatencyMs: number;
  errorPct: number;
}

export interface TrafficDns {
  query: string;
  rcode: string; // NOERROR | NXDOMAIN | SERVFAIL
  count: number;
  avgTtl: number;
  nxCount: number;
}

export interface TrafficDrop {
  sourceWorkload: string;
  destWorkload: string;
  reason: string;
  count: number;
}

export interface TrafficTimeRange {
  clusterId: string;
  from?: string; // ISO 8601
  to?: string; // ISO 8601
}

// ── Endpoints ────────────────────────────────────────────────────────────────
const BASE = "/kubernetes/traffic";

export const ENDPOINTS = {
  OVERVIEW: `${BASE}/overview`,
  SOURCES: `${BASE}/sources`,
  FLOWS: `${BASE}/flows`,
  TOP_PATHS: `${BASE}/top-paths`,
  DNS: `${BASE}/dns`,
  DROPS: `${BASE}/drops`,
} as const;

const DEFAULT_CLUSTER_ID = "prod-cluster-01";

// ── Mock data ────────────────────────────────────────────────────────────────
function mockOverview(): TrafficOverview {
  return {
    summary: {
      totalFlows: 18432,
      requestRate: 1284.6,
      errorRate: 1.8,
      droppedFlows: 142,
      activeSource: "hubble",
      servicePairs: 96,
      dnsQueries: 5321,
    },
    topTalkers: [
      { workload: "checkout", requestRate: 312.4 },
      { workload: "frontend", requestRate: 268.1 },
      { workload: "cart", requestRate: 154.7 },
      { workload: "payment", requestRate: 121.9 },
      { workload: "catalog", requestRate: 98.3 },
    ],
  };
}

function mockSources(clusterId: string): TrafficSources {
  return {
    cluster: clusterId,
    active: "hubble",
    detected: [
      { name: "Hubble (Cilium)", status: "active", version: "1.15.3", native: true },
      { name: "Istio Telemetry", status: "installed", version: "1.21.0", native: false },
    ],
    notDetected: [{ name: "Caretta" }, { name: "Pixie" }, { name: "Kubeshark" }],
    recommended: {
      name: "Hubble (Cilium)",
      reason:
        "eBPF-native L3/L4/L7 flow visibility with zero sidecars — lowest overhead for service-pair, DNS and drop analytics.",
      installCommand: "cilium hubble enable --ui",
    },
  };
}

function mockFlows(namespace?: string): TrafficFlowsResponse {
  const all: TrafficFlow[] = [
    { srcWorkload: "frontend", srcNamespace: "shop", dstWorkload: "cart", dstNamespace: "shop", protocol: "TCP", l7Protocol: "HTTP", requestRate: 268.1, errorRate: 0.4, bytesSent: 8_400_000, bytesRecv: 12_100_000, avgLatencyMs: 14.2 },
    { srcWorkload: "checkout", srcNamespace: "shop", dstWorkload: "payment", dstNamespace: "payments", protocol: "TCP", l7Protocol: "gRPC", requestRate: 121.9, errorRate: 2.1, bytesSent: 3_200_000, bytesRecv: 2_900_000, avgLatencyMs: 32.8 },
    { srcWorkload: "cart", srcNamespace: "shop", dstWorkload: "redis", dstNamespace: "data", protocol: "TCP", l7Protocol: "RESP", requestRate: 154.7, errorRate: 0.0, bytesSent: 1_100_000, bytesRecv: 4_600_000, avgLatencyMs: 1.9 },
    { srcWorkload: "catalog", srcNamespace: "shop", dstWorkload: "postgres", dstNamespace: "data", protocol: "TCP", l7Protocol: "Postgres", requestRate: 98.3, errorRate: 0.9, bytesSent: 2_400_000, bytesRecv: 18_900_000, avgLatencyMs: 6.4 },
    { srcWorkload: "frontend", srcNamespace: "shop", dstWorkload: "catalog", dstNamespace: "shop", protocol: "TCP", l7Protocol: "HTTP", requestRate: 212.0, errorRate: 1.2, bytesSent: 6_800_000, bytesRecv: 9_300_000, avgLatencyMs: 11.1 },
    { srcWorkload: "payment", srcNamespace: "payments", dstWorkload: "kafka", dstNamespace: "streaming", protocol: "TCP", l7Protocol: "Kafka", requestRate: 64.5, errorRate: 3.6, bytesSent: 5_100_000, bytesRecv: 800_000, avgLatencyMs: 22.0 },
  ];
  const items = namespace
    ? all.filter((f) => f.srcNamespace === namespace || f.dstNamespace === namespace)
    : all;
  return { items, total: items.length };
}

function mockTopPaths(): { items: TrafficPath[] } {
  return {
    items: [
      { httpMethod: "GET", httpPath: "/api/products", count: 48210, avgLatencyMs: 11.4, errorPct: 0.6 },
      { httpMethod: "POST", httpPath: "/api/cart/add", count: 21044, avgLatencyMs: 18.9, errorPct: 1.1 },
      { httpMethod: "POST", httpPath: "/api/checkout", count: 8123, avgLatencyMs: 42.7, errorPct: 2.8 },
      { httpMethod: "GET", httpPath: "/api/user/profile", count: 15330, avgLatencyMs: 9.2, errorPct: 0.3 },
      { httpMethod: "DELETE", httpPath: "/api/cart/{id}", count: 3902, avgLatencyMs: 15.1, errorPct: 0.9 },
    ],
  };
}

function mockDns(): { items: TrafficDns[] } {
  return {
    items: [
      { query: "payment.payments.svc.cluster.local", rcode: "NOERROR", count: 12043, avgTtl: 30, nxCount: 0 },
      { query: "redis.data.svc.cluster.local", rcode: "NOERROR", count: 9821, avgTtl: 30, nxCount: 0 },
      { query: "legacy-api.shop.svc.cluster.local", rcode: "NXDOMAIN", count: 412, avgTtl: 0, nxCount: 412 },
      { query: "kafka.streaming.svc.cluster.local", rcode: "NOERROR", count: 5310, avgTtl: 30, nxCount: 0 },
      { query: "external.vendor.example.com", rcode: "SERVFAIL", count: 88, avgTtl: 0, nxCount: 0 },
    ],
  };
}

function mockDrops(): { items: TrafficDrop[] } {
  return {
    items: [
      { sourceWorkload: "frontend", destWorkload: "admin-api", reason: "Policy denied (NetworkPolicy)", count: 96 },
      { sourceWorkload: "cart", destWorkload: "payment", reason: "Connection timeout", count: 24 },
      { sourceWorkload: "catalog", destWorkload: "postgres", reason: "TCP reset", count: 14 },
      { sourceWorkload: "payment", destWorkload: "kafka", reason: "Policy denied (NetworkPolicy)", count: 8 },
    ],
  };
}

// ── Requests ─────────────────────────────────────────────────────────────────
export async function getTrafficOverview(
  q: TrafficTimeRange,
): Promise<TrafficOverview> {
  if (config.useMock) return mockOverview();
  const params: Record<string, string> = { clusterId: q.clusterId };
  if (q.from) params.from = q.from;
  if (q.to) params.to = q.to;
  return iamClient.get<TrafficOverview>(ENDPOINTS.OVERVIEW, { params });
}

export async function getTrafficSources(
  clusterId: string = DEFAULT_CLUSTER_ID,
): Promise<TrafficSources> {
  if (config.useMock) return mockSources(clusterId);
  return iamClient.get<TrafficSources>(ENDPOINTS.SOURCES, {
    params: { clusterId },
  });
}

export interface TrafficFlowsQuery extends TrafficTimeRange {
  namespace?: string;
  limit?: number;
  offset?: number;
}

export async function getTrafficFlows(
  q: TrafficFlowsQuery,
): Promise<TrafficFlowsResponse> {
  if (config.useMock) return mockFlows(q.namespace);
  const params: Record<string, string> = { clusterId: q.clusterId };
  if (q.namespace) params.namespace = q.namespace;
  if (q.from) params.from = q.from;
  if (q.to) params.to = q.to;
  if (q.limit != null) params.limit = String(q.limit);
  if (q.offset != null) params.offset = String(q.offset);
  return iamClient.get<TrafficFlowsResponse>(ENDPOINTS.FLOWS, { params });
}

export interface TrafficLimitQuery extends TrafficTimeRange {
  limit?: number;
}

export async function getTrafficTopPaths(
  q: TrafficLimitQuery,
): Promise<{ items: TrafficPath[] }> {
  if (config.useMock) return mockTopPaths();
  const params: Record<string, string> = { clusterId: q.clusterId };
  if (q.from) params.from = q.from;
  if (q.to) params.to = q.to;
  if (q.limit != null) params.limit = String(q.limit);
  return iamClient.get<{ items: TrafficPath[] }>(ENDPOINTS.TOP_PATHS, { params });
}

export async function getTrafficDns(
  q: TrafficLimitQuery,
): Promise<{ items: TrafficDns[] }> {
  if (config.useMock) return mockDns();
  const params: Record<string, string> = { clusterId: q.clusterId };
  if (q.from) params.from = q.from;
  if (q.to) params.to = q.to;
  if (q.limit != null) params.limit = String(q.limit);
  return iamClient.get<{ items: TrafficDns[] }>(ENDPOINTS.DNS, { params });
}

export async function getTrafficDrops(
  q: TrafficLimitQuery,
): Promise<{ items: TrafficDrop[] }> {
  if (config.useMock) return mockDrops();
  const params: Record<string, string> = { clusterId: q.clusterId };
  if (q.from) params.from = q.from;
  if (q.to) params.to = q.to;
  if (q.limit != null) params.limit = String(q.limit);
  return iamClient.get<{ items: TrafficDrop[] }>(ENDPOINTS.DROPS, { params });
}
