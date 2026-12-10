import { makeContext } from "./context";
import {
  generateKubernetes,
  K8S_PROVIDERS,
  POD_PHASES,
} from "./kubernetes";

const FROM = Date.UTC(2026, 7, 17, 0, 0);
const NOW = FROM + 6 * 3600_000;

function makeCtx() {
  return makeContext({ orgId: "org-1", from: FROM, now: NOW, seed: 1212 });
}

describe("kubernetes generator", () => {
  it("object graph is referentially intact (pods→ns→cluster, pods→node)", () => {
    const b = generateKubernetes(makeCtx());
    expect(b.clusters).toHaveLength(3);
    const clusterIds = new Set(b.clusters.map((c) => c.id));
    const nsIds = new Set(b.namespaces.map((n) => n.id));
    const nodeIds = new Set(b.nodes.map((n) => n.id));
    expect(nsIds.size).toBe(15); // 3 clusters × 5 namespaces
    for (const n of b.namespaces) expect(clusterIds.has(n.cluster_id)).toBe(true);
    for (const n of b.nodes) expect(clusterIds.has(n.cluster_id)).toBe(true);
    for (const d of b.deployments) {
      expect(clusterIds.has(d.cluster_id)).toBe(true);
      expect(nsIds.has(d.namespace_id)).toBe(true);
      expect(d.organization_id).toBe("org-1");
      expect(JSON.parse(d.strategy)).toEqual({ type: "RollingUpdate" });
    }
    for (const p of b.pods) {
      expect(clusterIds.has(p.cluster_id)).toBe(true);
      expect(nsIds.has(p.namespace_id)).toBe(true);
      expect(nodeIds.has(p.node_id)).toBe(true);
      expect(POD_PHASES).toContain(p.phase as (typeof POD_PHASES)[number]);
    }
  });

  it("node kubernetes_version uses the schema column name (no kubelet_version)", () => {
    const b = generateKubernetes(makeCtx());
    for (const n of b.nodes) {
      expect(n).toHaveProperty("kubernetes_version");
      expect(n).not.toHaveProperty("kubelet_version");
      expect(n).not.toHaveProperty("organization_id"); // org lives on cluster
      expect(["Ready", "NotReady"]).toContain(n.status);
      expect(Number(n.cpu_capacity)).toBeGreaterThan(0);
      expect(n.memory_capacity).toMatch(/Ki$/);
    }
    for (const c of b.clusters) {
      expect(K8S_PROVIDERS).toContain(c.provider as (typeof K8S_PROVIDERS)[number]);
      expect(c.node_count).toBeGreaterThan(0);
    }
  });

  it("ready_replicas never exceed desired replicas", () => {
    const b = generateKubernetes(makeCtx());
    for (const d of b.deployments) {
      expect(d.ready_replicas).toBeLessThanOrEqual(d.replicas);
      expect(d.available_replicas).toBeLessThanOrEqual(d.replicas);
    }
  });

  it("metrics only use valid resource types and are inside the window", () => {
    const b = generateKubernetes(makeCtx());
    const clusterIds = new Set(b.clusters.map((c) => c.id));
    expect(b.metrics.length).toBeGreaterThan(100);
    for (const m of b.metrics) {
      expect(clusterIds.has(m.cluster_id)).toBe(true);
      expect(["node", "pod", "deployment"]).toContain(m.resource_type);
      expect(["k8s.node.cpu.usage", "k8s.node.memory.usage", "k8s.pod.restarts", "k8s.deployment.ready_replicas"]).toContain(m.metric_name);
      const ts = Date.parse(m.timestamp + "Z");
      expect(ts).toBeGreaterThanOrEqual(FROM);
      expect(ts).toBeLessThanOrEqual(NOW);
      expect(m.labels.cluster).toMatch(/^[0-9a-f-]{8}$/);
    }
  });

  it("most pods Running; CrashLoopBackOff implies restarts > 0", () => {
    const b = generateKubernetes(makeCtx());
    const running = b.pods.filter((p) => p.phase === "Running").length;
    expect(running / b.pods.length).toBeGreaterThan(0.6);
    for (const p of b.pods) {
      if (p.phase === "CrashLoopBackOff") expect(p.restart_count).toBeGreaterThan(0);
      if (p.phase === "Pending") expect(p.restart_count).toBe(0);
    }
  });

  it("is deterministic", () => {
    expect(generateKubernetes(makeCtx())).toEqual(generateKubernetes(makeCtx()));
  });
});
