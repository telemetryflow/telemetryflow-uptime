// =============================================================================
// Mock data — Kubernetes Topology Explorer (Wave 1)
// Deterministic mock graph mirroring the backend GET /topology contract.
// =============================================================================

export type TopologyViewMode = "resources" | "traffic";
export type TopologyNodeHealth = "healthy" | "degraded" | "unhealthy" | "unknown";
export type TopologyEdgeType =
  | "routes-to"
  | "exposes"
  | "manages"
  | "uses"
  | "protects"
  | "configures";
export type TopologyPolicyEffect = "allowed" | "blocked" | "unprotected";

export interface TopologyNode {
  id: string;
  kind: string;
  name: string;
  namespace: string;
  status: TopologyNodeHealth;
  data: Record<string, unknown>;
}

export interface TopologyEdge {
  id: string;
  source: string;
  target: string;
  type: TopologyEdgeType;
  policyEffect: TopologyPolicyEffect;
  label?: string;
}

export interface TopologySnapshotMeta {
  snapshotId: string;
  clusterId: string;
  viewMode: TopologyViewMode;
  builtAt: string;
  nodeCount: number;
  edgeCount: number;
  summaryMode: boolean;
  largeCluster: boolean;
  requiresNamespaceFilter: boolean;
}

export interface TopologyResponse {
  snapshot: TopologySnapshotMeta;
  nodes: TopologyNode[];
  edges: TopologyEdge[];
}

export interface TopologyRelationshipRef {
  kind: string;
  name: string;
  namespace: string;
}

export interface TopologyRelationships {
  owner: TopologyRelationshipRef | null;
  services: TopologyRelationshipRef[];
  ingresses: TopologyRelationshipRef[];
  configRefs: TopologyRelationshipRef[];
  consumers: TopologyRelationshipRef[];
  scalers: TopologyRelationshipRef[];
  scaleTarget: TopologyRelationshipRef | null;
  pdbs: TopologyRelationshipRef[];
  networkPolicies: TopologyRelationshipRef[];
  pods: TopologyRelationshipRef[];
  managedBy: string | null;
}

interface MockQuery {
  clusterId: string;
  namespace?: string[];
  view?: TopologyViewMode;
  policyEffect?: boolean;
}

const HEALTH_CYCLE: TopologyNodeHealth[] = [
  "healthy",
  "healthy",
  "healthy",
  "degraded",
  "unhealthy",
  "unknown",
];

// A small, realistic two-namespace cluster: ingress -> service -> deployment ->
// replicaset -> pods, plus configmap/hpa/pdb/networkpolicy relationships.
function buildNamespaceGraph(ns: string, seed: number): {
  nodes: TopologyNode[];
  edges: TopologyEdge[];
} {
  const p = (s: string) => `${ns}/${s}`;
  const h = (i: number): TopologyNodeHealth => HEALTH_CYCLE[(i + seed) % HEALTH_CYCLE.length];

  const nodes: TopologyNode[] = [
    { id: p("ing/web"), kind: "Ingress", name: "web", namespace: ns, status: h(0), data: { host: `${ns}.example.com`, class: "nginx" } },
    { id: p("svc/web"), kind: "Service", name: "web", namespace: ns, status: h(1), data: { type: "ClusterIP", clusterIP: "10.0.0.10", ports: "80/TCP" } },
    { id: p("deploy/web"), kind: "Deployment", name: "web", namespace: ns, status: h(2), data: { replicas: 3, ready: 3, image: "web:1.4.2" } },
    { id: p("rs/web-7c9"), kind: "ReplicaSet", name: "web-7c9", namespace: ns, status: h(3), data: { replicas: 3 } },
    { id: p("pod/web-7c9-a"), kind: "Pod", name: "web-7c9-a", namespace: ns, status: h(4), data: { node: "worker-01", phase: "Running" } },
    { id: p("pod/web-7c9-b"), kind: "Pod", name: "web-7c9-b", namespace: ns, status: h(5), data: { node: "worker-02", phase: "Running" } },
    { id: p("cm/web-config"), kind: "ConfigMap", name: "web-config", namespace: ns, status: "unknown", data: { keys: 4 } },
    { id: p("hpa/web"), kind: "HorizontalPodAutoscaler", name: "web", namespace: ns, status: h(1), data: { min: 2, max: 8, current: 3 } },
    { id: p("pdb/web"), kind: "PodDisruptionBudget", name: "web", namespace: ns, status: "healthy", data: { minAvailable: 2 } },
    { id: p("np/web"), kind: "NetworkPolicy", name: "web", namespace: ns, status: "healthy", data: { podSelector: "app=web" } },
  ];

  const eff = (a: TopologyPolicyEffect): TopologyPolicyEffect => a;
  const edges: TopologyEdge[] = [
    { id: p("e/ing-svc"), source: p("ing/web"), target: p("svc/web"), type: "routes-to", policyEffect: eff("allowed"), label: "routes-to" },
    { id: p("e/svc-deploy"), source: p("svc/web"), target: p("deploy/web"), type: "exposes", policyEffect: eff("allowed"), label: "exposes" },
    { id: p("e/deploy-rs"), source: p("deploy/web"), target: p("rs/web-7c9"), type: "manages", policyEffect: eff("allowed"), label: "manages" },
    { id: p("e/rs-pod-a"), source: p("rs/web-7c9"), target: p("pod/web-7c9-a"), type: "manages", policyEffect: eff("allowed"), label: "manages" },
    { id: p("e/rs-pod-b"), source: p("rs/web-7c9"), target: p("pod/web-7c9-b"), type: "manages", policyEffect: eff("blocked"), label: "manages" },
    { id: p("e/pod-cm"), source: p("pod/web-7c9-a"), target: p("cm/web-config"), type: "configures", policyEffect: eff("unprotected"), label: "configures" },
    { id: p("e/hpa-deploy"), source: p("hpa/web"), target: p("deploy/web"), type: "manages", policyEffect: eff("allowed"), label: "scales" },
    { id: p("e/np-deploy"), source: p("np/web"), target: p("deploy/web"), type: "protects", policyEffect: eff("allowed"), label: "protects" },
    { id: p("e/pdb-deploy"), source: p("pdb/web"), target: p("deploy/web"), type: "protects", policyEffect: eff("unprotected"), label: "budget" },
    { id: p("e/svc-pod-a"), source: p("svc/web"), target: p("pod/web-7c9-a"), type: "uses", policyEffect: eff("allowed"), label: "endpoints" },
  ];

  return { nodes, edges };
}

const ALL_NAMESPACES = ["production", "staging", "platform"];

export function mockNamespaces(): string[] {
  return [...ALL_NAMESPACES];
}

// Traffic view keeps only Ingress -> Service -> Pod (+ endpoints uses).
const TRAFFIC_KINDS = new Set(["Ingress", "Service", "Pod"]);

export function buildMockTopology(q: MockQuery): TopologyResponse {
  const view: TopologyViewMode = q.view ?? "resources";
  const namespaces =
    q.namespace && q.namespace.length ? q.namespace : ALL_NAMESPACES;

  let nodes: TopologyNode[] = [];
  let edges: TopologyEdge[] = [];
  namespaces.forEach((ns, i) => {
    const g = buildNamespaceGraph(ns, i);
    nodes = nodes.concat(g.nodes);
    edges = edges.concat(g.edges);
  });

  if (view === "traffic") {
    nodes = nodes.filter((n) => TRAFFIC_KINDS.has(n.kind));
    const ids = new Set(nodes.map((n) => n.id));
    edges = edges.filter((e) => ids.has(e.source) && ids.has(e.target));
  }

  // In mock/demo mode the full graph is intentionally small enough to render
  // directly, so never gate it behind a namespace selection (otherwise the
  // Topology Explorer opens empty with a "pick a namespace" prompt). The real
  // backend still sets this flag for genuinely large clusters.
  const largeCluster = false;

  return {
    snapshot: {
      snapshotId: `snap-${Date.now().toString(36)}`,
      clusterId: q.clusterId,
      viewMode: view,
      builtAt: new Date().toISOString(),
      nodeCount: nodes.length,
      edgeCount: edges.length,
      summaryMode: false,
      largeCluster,
      requiresNamespaceFilter: false,
    },
    nodes,
    edges,
  };
}

export function buildMockNeighborhood(
  nodeId: string,
  depth: number,
): Pick<TopologyResponse, "nodes" | "edges"> {
  const full = buildMockTopology({ clusterId: "mock", view: "resources" });
  const keep = new Set<string>([nodeId]);
  let frontier = new Set<string>([nodeId]);
  for (let d = 0; d < Math.max(1, depth); d++) {
    const next = new Set<string>();
    full.edges.forEach((e) => {
      if (frontier.has(e.source) && !keep.has(e.target)) next.add(e.target);
      if (frontier.has(e.target) && !keep.has(e.source)) next.add(e.source);
    });
    next.forEach((id) => keep.add(id));
    frontier = next;
  }
  return {
    nodes: full.nodes.filter((n) => keep.has(n.id)),
    edges: full.edges.filter((e) => keep.has(e.source) && keep.has(e.target)),
  };
}

export function buildMockRelationships(q: {
  namespace: string;
  kind: string;
  name: string;
}): TopologyRelationships {
  const ns = q.namespace || "production";
  const ref = (kind: string, name: string): TopologyRelationshipRef => ({
    kind,
    name,
    namespace: ns,
  });
  return {
    owner: ref("ReplicaSet", "web-7c9"),
    services: [ref("Service", "web")],
    ingresses: [ref("Ingress", "web")],
    configRefs: [ref("ConfigMap", "web-config")],
    consumers: [ref("Service", "web")],
    scalers: [ref("HorizontalPodAutoscaler", "web")],
    scaleTarget: ref("Deployment", "web"),
    pdbs: [ref("PodDisruptionBudget", "web")],
    networkPolicies: [ref("NetworkPolicy", "web")],
    pods: [ref("Pod", "web-7c9-a"), ref("Pod", "web-7c9-b")],
    managedBy: "Helm",
  };
}
