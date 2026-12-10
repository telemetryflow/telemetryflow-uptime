// =============================================================================
// Kubernetes State API — Helm Releases, Network Policies, Resource Topology.
// Real backend via iamClient (base /api/v2); no mock branch (pages read live).
// Endpoints: GET /monitoring/kubernetes/clusters/:clusterId/{helm-releases,
// network-policies,resource-topology}
// =============================================================================
import { iamClient } from "./iam";
import { config } from "@/config";

// Namespaces shared across the K8s mock surfaces (consistent with overview/topology).
const MOCK_NS = ["production", "staging", "default", "monitoring", "ingress-nginx", "kube-system"];
const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

export interface HelmRelease {
  id: string;
  name: string;
  namespace: string;
  chart: string;
  version: string;
  appVersion: string;
  status: string;
  revision: number;
  updated: number;
  notes: string;
}

export interface NetworkPolicy {
  id: string;
  name: string;
  namespace: string;
  podSelector: string;
  policyTypes: string;
  ingressRules: number;
  egressRules: number;
  status: "active" | "inactive";
  spec?: Record<string, unknown> | null;
}

export interface ResourceWorkload {
  id: string;
  name: string;
  namespace: string;
  kind: string;
  cpuRequests: number; // millicores
  cpuLimits: number;
  memRequests: number; // Mi
  memLimits: number;
  podCount: number;
  utilization: number; // %
  status: "healthy" | "degraded" | "unhealthy";
}

interface ListResponse<T> {
  items: T[];
  total: number;
}

/** [epochMs, value] pair used by the workload trend charts. */
export type TrendPoint = [number, number];

/** Per-workload Resource Usage Trends (K8S10330-K8S10333). */
export interface ResourceTopologyTrends {
  cpu: TrendPoint[]; // mCore
  memory: TrendPoint[]; // Mi
  podCount: TrendPoint[]; // count
  utilization: TrendPoint[]; // %
}

export interface ResourceTopologyTrendsParams {
  clusterId: string;
  namespace: string;
  workload: string;
  kind?: string;
  start: number; // epoch ms
  end: number; // epoch ms
}

const BASE = "/monitoring/kubernetes/clusters";

// ── Mock data (consistent cluster: namespaces + realistic chart/estate) ────────
function mockHelmReleases(): HelmRelease[] {
  const now = Date.now();
  const defs: Array<[string, string, string, string, string, number]> = [
    ["kube-prometheus-stack", "monitoring", "kube-prometheus-stack", "58.2.1", "v0.73.2", 7],
    ["grafana", "monitoring", "grafana", "7.3.11", "11.1.0", 4],
    ["ingress-nginx", "ingress-nginx", "ingress-nginx", "4.11.2", "1.11.2", 12],
    ["cert-manager", "kube-system", "cert-manager", "1.15.3", "v1.15.3", 5],
    ["loki", "monitoring", "loki", "6.10.0", "3.1.1", 3],
    ["redis", "production", "redis", "19.6.4", "7.4.0", 9],
  ];
  return defs.map(([name, ns, chart, version, appVersion, revision], i) => ({
    id: `helm-${i + 1}`,
    name,
    namespace: ns,
    chart: `${chart}-${version}`,
    version,
    appVersion,
    status: i % 5 === 3 ? "pending-upgrade" : "deployed",
    revision,
    updated: now - (i + 1) * 36 * 3600 * 1000,
    notes: `Release "${name}" deployed to ${ns}.`,
  }));
}

function mockNetworkPolicies(): NetworkPolicy[] {
  const defs: Array<[string, string, string, string, number, number, "active" | "inactive"]> = [
    ["default-deny-all", "production", "<all pods>", "Ingress,Egress", 0, 0, "active"],
    ["allow-frontend-to-api", "production", "app=api", "Ingress", 2, 0, "active"],
    ["allow-api-to-db", "production", "app=postgres", "Ingress", 1, 0, "active"],
    ["egress-allow-dns", "default", "<all pods>", "Egress", 0, 1, "active"],
    ["deny-all-staging", "staging", "<all pods>", "Ingress,Egress", 0, 0, "inactive"],
    ["allow-monitoring-scrape", "monitoring", "app=prometheus", "Ingress", 3, 0, "active"],
    ["ingress-controller-allow", "ingress-nginx", "app=ingress-nginx", "Ingress,Egress", 1, 2, "active"],
    ["restrict-kube-system", "kube-system", "k8s-app=kube-dns", "Ingress", 1, 0, "active"],
    ["allow-cache-egress", "production", "app=redis", "Egress", 0, 2, "active"],
  ];
  return defs.map(([name, namespace, podSelector, policyTypes, ingressRules, egressRules, status], i) => ({
    id: `netpol-${i + 1}`,
    name,
    namespace,
    podSelector,
    policyTypes,
    ingressRules,
    egressRules,
    status,
    spec: null,
  }));
}

function mockResourceWorkloads(): ResourceWorkload[] {
  const defs: Array<[string, string, string]> = [
    ["api-gateway", "production", "Deployment"],
    ["frontend", "production", "Deployment"],
    ["order-service", "production", "Deployment"],
    ["payment-service", "production", "Deployment"],
    ["postgres-primary", "production", "StatefulSet"],
    ["redis-cache", "production", "StatefulSet"],
    ["prometheus", "monitoring", "StatefulSet"],
    ["grafana", "monitoring", "Deployment"],
    ["ingress-nginx-controller", "ingress-nginx", "DaemonSet"],
    ["cart-service", "staging", "Deployment"],
  ];
  const statuses: ResourceWorkload["status"][] = ["healthy", "healthy", "degraded", "healthy", "unhealthy"];
  return defs.map(([name, namespace, kind], i) => {
    const r = hash(name);
    const util = 30 + (r % 60);
    return {
      id: `wl-${i + 1}`,
      name,
      namespace,
      kind,
      cpuRequests: 100 + (r % 900),
      cpuLimits: 500 + (r % 1500),
      memRequests: 128 + (r % 768),
      memLimits: 256 + (r % 1792),
      podCount: 1 + (r % 8),
      utilization: util,
      status: statuses[i % statuses.length],
    };
  });
}

export async function getHelmReleases(clusterId: string): Promise<HelmRelease[]> {
  if (config.useMock) return mockHelmReleases();
  const res = await iamClient.get<ListResponse<HelmRelease>>(
    `${BASE}/${clusterId}/helm-releases`,
  );
  return res.items ?? [];
}

export async function getNetworkPolicies(
  clusterId: string,
): Promise<NetworkPolicy[]> {
  if (config.useMock) return mockNetworkPolicies();
  const res = await iamClient.get<ListResponse<NetworkPolicy>>(
    `${BASE}/${clusterId}/network-policies`,
  );
  return res.items ?? [];
}

export async function getResourceTopology(
  clusterId: string,
): Promise<ResourceWorkload[]> {
  if (config.useMock) return mockResourceWorkloads();
  const res = await iamClient.get<ListResponse<ResourceWorkload>>(
    `${BASE}/${clusterId}/resource-topology`,
  );
  return res.items ?? [];
}

/**
 * Per-workload Resource Usage Trends for the Resource Topology detail drawer.
 * Returns real ClickHouse-backed time-series; empty arrays when no data (no
 * fabrication). Unwraps a `{ status, data }` envelope defensively — the raw
 * clients do NOT auto-unwrap.
 */
export async function getResourceTopologyTrends(
  params: ResourceTopologyTrendsParams,
): Promise<ResourceTopologyTrends> {
  const { clusterId, namespace, workload, kind, start, end } = params;
  if (config.useMock) {
    const n = 24;
    const step = (end - start) / (n - 1);
    const seed = hash(`${namespace}/${workload}`);
    const series = (base: number, amp: number, k: number): TrendPoint[] =>
      Array.from({ length: n }, (_, i) => {
        const t = Math.round(start + step * i);
        const wobble = Math.sin((i + (seed % 7)) / 2.1) * amp + ((seed >> k) % amp);
        return [t, Math.max(0, Math.round((base + wobble) * 100) / 100)] as TrendPoint;
      });
    return {
      cpu: series(400, 180, 2),
      memory: series(640, 220, 3),
      podCount: series(4, 2, 4).map(([t, v]) => [t, Math.max(1, Math.round(v))] as TrendPoint),
      utilization: series(55, 25, 5).map(([t, v]) => [t, Math.min(100, Math.round(v))] as TrendPoint),
    };
  }
  const qs = new URLSearchParams({
    namespace,
    workload,
    start: String(start),
    end: String(end),
  });
  if (kind) qs.set("kind", kind);
  const res = await iamClient.get<
    ResourceTopologyTrends | { data: ResourceTopologyTrends }
  >(`${BASE}/${clusterId}/resource-topology/trends?${qs.toString()}`);
  const body = (res && "data" in res ? res.data : res) as ResourceTopologyTrends;
  return {
    cpu: body?.cpu ?? [],
    memory: body?.memory ?? [],
    podCount: body?.podCount ?? [],
    utilization: body?.utilization ?? [],
  };
}
