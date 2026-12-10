/**
 * kubernetes generator — cluster → nodes → namespaces → deployments → pods
 * with a consistent object graph (ids resolved BEFORE any insert) plus CH
 * node/pod/deployment metrics that follow the diurnal curve and incident
 * windows (NotReady nodes, CrashLoopBackOff pods, restart storms).
 */
import {
  SEVERITY_IMPACT,
  alphanumeric,
  clamp,
  gauss,
  incidentAt,
  iso,
  pick,
  randInt,
  trafficFactor,
  type FakerContext,
  uuid,
  trafficWeightedTimestamp,
} from "./context";

export const K8S_PROVIDERS = ["self-managed", "k3s", "eks", "gke", "rancher"] as const;
export const K8S_NAMESPACES = ["production", "staging", "kube-system", "monitoring", "default"] as const;
export const POD_PHASES = ["Running", "Pending", "Failed", "CrashLoopBackOff", "Succeeded"] as const;

export interface K8sClusterRow { id: string; organization_id: string; name: string; display_name: string; provider: string; region: string; status: string; node_count: number; labels: string; annotations: string }
export interface K8sNodeRow { id: string; cluster_id: string; name: string; status: string; kubernetes_version: string; os_image: string; cpu_capacity: string; memory_capacity: string }
export interface K8sNamespaceRow { id: string; cluster_id: string; name: string; status: string }
export interface K8sDeploymentRow { id: string; cluster_id: string; namespace_id: string; name: string; replicas: number; ready_replicas: number; available_replicas: number; strategy: string; organization_id: string }
export interface K8sPodRow { id: string; cluster_id: string; namespace_id: string; node_id: string; name: string; phase: string; restart_count: number }
export interface K8sMetricRow { timestamp: string; cluster_id: string; resource_type: string; resource_name: string; namespace: string; metric_name: string; value: number; labels: Record<string, string> }

export interface K8sBundle {
  clusters: K8sClusterRow[];
  nodes: K8sNodeRow[];
  namespaces: K8sNamespaceRow[];
  deployments: K8sDeploymentRow[];
  pods: K8sPodRow[];
  metrics: K8sMetricRow[];
}

const APPS = ["api-gateway", "auth-service", "query-service", "ingest-collector", "notification-worker", "search-indexer"];

/** Service → k8s cluster index mapping so incidents land on one cluster. */
const SERVICE_TO_CLUSTER: Record<string, number> = {
  "api-gateway": 0,
  "auth-service": 0,
  "query-service": 1,
  "ingest-collector": 2,
  "notification-worker": 2,
  "search-indexer": 1,
};

function podPhase(ctx: FakerContext, ts: number, service: string): { phase: string; restarts: number } {
  const incident = incidentAt(ctx.incidents, service, ts);
  if (incident && ctx.rng() < 0.35 * (SEVERITY_IMPACT[incident.severity].errorRate / 4)) {
    return { phase: "CrashLoopBackOff", restarts: randInt(ctx.rng, 3, 12) };
  }
  const r = ctx.rng();
  if (r < 0.92) return { phase: "Running", restarts: ctx.rng() < 0.2 ? randInt(ctx.rng, 1, 2) : 0 };
  if (r < 0.96) return { phase: "Pending", restarts: 0 };
  if (r < 0.985) return { phase: "Failed", restarts: randInt(ctx.rng, 1, 4) };
  return { phase: "Succeeded", restarts: 0 };
}

export function generateKubernetes(ctx: FakerContext): K8sBundle {
  const clusters: K8sClusterRow[] = [];
  const nodes: K8sNodeRow[] = [];
  const namespaces: K8sNamespaceRow[] = [];
  const deployments: K8sDeploymentRow[] = [];
  const pods: K8sPodRow[] = [];
  const metrics: K8sMetricRow[] = [];
  const clusterIds: string[] = [];

  // Incident anchor times per cluster (for NotReady windows)
  const incidentClusters = new Map<number, boolean>();
  for (const inc of ctx.incidents) {
    const ci = SERVICE_TO_CLUSTER[inc.service];
    if (ci !== undefined) incidentClusters.set(ci, true);
  }

  for (let i = 0; i < 3; i++) {
    const id = uuid(ctx.rng);
    clusterIds.push(id);
    clusters.push({
      id,
      organization_id: ctx.orgId,
      name: `prod-cluster-${i + 1}`,
      display_name: `Production Cluster ${i + 1}`,
      provider: pick(ctx.rng, K8S_PROVIDERS),
      region: pick(ctx.rng, ["ap-southeast-1", "us-east-1"]),
      status: "CONNECTED",
      node_count: 3 + i * 2,
      labels: JSON.stringify({ env: "production", tier: String(i + 1) }),
      annotations: "{}",
    });

    const nodeIds: string[] = [];
    for (let n = 0; n < 3 + i * 2; n++) {
      const nid = uuid(ctx.rng);
      nodeIds.push(nid);
      const cpuCap = pick(ctx.rng, [4, 8, 16]);
      nodes.push({
        id: nid,
        cluster_id: id,
        name: `node-${i}-${n}`,
        status: incidentClusters.get(i) && ctx.rng() < 0.3 ? "NotReady" : "Ready",
        kubernetes_version: "v1.31.2",
        os_image: pick(ctx.rng, ["Ubuntu 22.04", "Flatcar", "Amazon Linux 2023"]),
        cpu_capacity: String(cpuCap),
        memory_capacity: `${cpuCap * 8}Ki`,
      });
    }

    const nsIds: string[] = [];
    for (const ns of K8S_NAMESPACES) {
      const nsid = uuid(ctx.rng);
      nsIds.push(nsid);
      namespaces.push({ id: nsid, cluster_id: id, name: ns, status: "Active" });
    }

    for (const nsId of nsIds) {
      for (const app of APPS) {
        const depId = uuid(ctx.rng);
        const desired = randInt(ctx.rng, 2, 4);
        deployments.push({
          id: depId,
          cluster_id: id,
          namespace_id: nsId,
          name: app,
          replicas: desired,
          ready_replicas: desired,
          available_replicas: desired,
          strategy: JSON.stringify({ type: "RollingUpdate" }),
          organization_id: ctx.orgId,
        });
        for (let p = 0; p < 2; p++) {
          const ts = trafficWeightedTimestamp(ctx.rng, ctx.from, ctx.now);
          const { phase, restarts } = podPhase(ctx, ts, app);
          pods.push({
            id: uuid(ctx.rng),
            cluster_id: id,
            namespace_id: nsId,
            node_id: pick(ctx.rng, nodeIds),
            name: `${app}-${alphanumeric(ctx.rng, 5)}`,
            phase,
            restart_count: restarts,
          });
        }
      }
    }
  }

  // CH metrics — node cpu/mem follow diurnal; incident clusters run hot.
  const metricDefs = [
    { name: "k8s.node.cpu.usage", gen: (f: number, boost: number) => clamp(gauss(ctx.rng, 28 * f + boost, 4), 1, 99) },
    { name: "k8s.node.memory.usage", gen: (f: number, boost: number) => clamp(gauss(ctx.rng, 55 + 10 * f + boost * 0.4, 3), 1, 99) },
    { name: "k8s.pod.restarts", gen: () => (ctx.rng() < 0.06 ? randInt(ctx.rng, 1, 5) : 0) },
    { name: "k8s.deployment.ready_replicas", gen: () => randInt(ctx.rng, 1, 4) },
  ];
  for (let ci = 0; ci < clusterIds.length; ci++) {
    for (const m of metricDefs) {
      for (let b = 0; b < ctx.buckets; b++) {
        const ts = ctx.from + ((ctx.now - ctx.from) * b) / Math.max(ctx.buckets - 1, 1);
        const f = trafficFactor(ts) / 1.5;
        const incident = incidentClusters.get(ci)
          ? ctx.incidents.find((i) => (SERVICE_TO_CLUSTER[i.service] ?? -1) === ci && ts >= i.from && ts < i.to)
          : undefined;
        const boost = incident ? SEVERITY_IMPACT[incident.severity].cpuBoost : 0;
        metrics.push({
          timestamp: iso(ts),
          cluster_id: clusterIds[ci],
          resource_type: m.name.startsWith("k8s.pod") ? "pod" : m.name.startsWith("k8s.deployment") ? "deployment" : "node",
          resource_name: m.name.split(".").slice(1, 3).join("."),
          namespace: pick(ctx.rng, K8S_NAMESPACES),
          metric_name: m.name,
          value: Math.round(m.gen(f, boost) * 100) / 100,
          labels: { cluster: clusterIds[ci].slice(0, 8) },
        });
      }
    }
  }

  return { clusters, nodes, namespaces, deployments, pods, metrics };
}
