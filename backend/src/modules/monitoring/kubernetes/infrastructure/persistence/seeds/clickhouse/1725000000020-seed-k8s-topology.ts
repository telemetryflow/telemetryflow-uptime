/**
 * Kubernetes Topology Seed (ClickHouse): one recent bi-temporal snapshot per
 * cluster for the Topology Explorer / Resource Topology / Network Policy pages.
 *
 * Writes into db_k8s_topology_snapshots / _nodes / _edges — the same tables the
 * TopologyRepository read path selects (newest built_at per cluster/org). The
 * read path resolves the snapshot by (organization_id, cluster_id) then joins
 * nodes/edges on snapshot_id, so a single fresh snapshot is enough to populate
 * the graph. Node id = `${clusterId}:${namespace}:${kind}:${name}`,
 * edge id = `${type}:${sourceId}->${targetId}` (mirrors TopologyBuilder).
 *
 * Gated by demoSeedEnabled() (TELEMETRYFLOW_USE_MOCK=true OR SEED_DEMO_DATA=true).
 */

import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseSeed } from "../../../../../../../database/shared/BaseClickHouseSeed";

interface ClusterRow {
  id: string;
  name: string;
  region: string;
  organization_id: string;
}

type Health = "healthy" | "degraded" | "unhealthy" | "unknown";
type EdgeType =
  | "manages"
  | "exposes"
  | "routes-to"
  | "uses"
  | "configures"
  | "protects";
type PolicyEffect = "allowed" | "blocked" | "unprotected" | "";

interface NodeSpec {
  namespace: string;
  kind: string;
  name: string;
  status: Health;
  data: Record<string, unknown>;
}
interface EdgeSpec {
  source: string;
  target: string;
  type: EdgeType;
  label?: string;
  policyEffect?: PolicyEffect;
}

// namespace -> workloads to synthesize a Deployment/ReplicaSet/Pod/Service tier
const NAMESPACE_WORKLOADS: Record<string, string[]> = {
  production: ["api-gateway", "auth-service", "user-service", "web-frontend"],
  monitoring: ["prometheus", "grafana"],
  "kube-system": ["coredns", "kube-proxy"],
  "ingress-nginx": ["nginx-ingress"],
};

function chDateTime(iso: string): string {
  return iso.replace("T", " ").replace("Z", "");
}

export class SeedK8sTopology1725000000020 extends BaseClickHouseSeed {
  name = "SeedK8sTopology1725000000020";
  moduleName = "monitoring-kubernetes";
  order = 20;
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    if (!this.demoSeedEnabled()) {
      this.logSkip(
        "demo seeding disabled (set TELEMETRYFLOW_USE_MOCK=true or SEED_DEMO_DATA=true) — real agents populate these",
      );
      return;
    }

    const clusters = await this.resolveClusters();
    if (!clusters.length) {
      this.logError(
        "No kubernetes_clusters in PostgreSQL — run the PG KubernetesClustersSeed first",
      );
      return;
    }

    if (await this.hasRecords(client, database, "db_k8s_topology_snapshots")) {
      this.logSkip("db_k8s_topology_snapshots already has rows");
      return;
    }

    const builtAtIso = new Date().toISOString();
    const builtAt = chDateTime(builtAtIso);
    let totalNodes = 0;
    let totalEdges = 0;

    for (const cluster of clusters) {
      const { nodes, edges } = this.buildGraph(cluster.id);
      const snapshotId = `snap-${cluster.id}-${Date.now()}`;
      const base = {
        cluster_id: cluster.id,
        organization_id: cluster.organization_id,
        built_at: builtAt,
      };

      await this.insertBatch(client, database, "db_k8s_topology_snapshots", [
        {
          snapshot_id: snapshotId,
          ...base,
          tenant_id: "",
          view_mode: "resources",
          node_count: nodes.length,
          edge_count: edges.length,
          summary_mode: 0,
        },
      ]);

      await this.insertBatch(
        client,
        database,
        "db_k8s_topology_nodes",
        nodes.map((n) => ({
          snapshot_id: snapshotId,
          node_id: this.nodeId(cluster.id, n),
          ...base,
          kind: n.kind,
          namespace: n.namespace,
          name: n.name,
          status: n.status,
          data: JSON.stringify(n.data),
          relationships: "",
        })),
      );

      await this.insertBatch(
        client,
        database,
        "db_k8s_topology_edges",
        edges.map((e) => ({
          snapshot_id: snapshotId,
          edge_id: `${e.type}:${e.source}->${e.target}`,
          ...base,
          source_id: e.source,
          target_id: e.target,
          type: e.type,
          policy_effect: e.policyEffect ?? "",
          label: e.label ?? "",
        })),
      );

      totalNodes += nodes.length;
      totalEdges += edges.length;
      this.logSuccess(
        `Cluster ${cluster.name}: ${nodes.length} nodes, ${edges.length} edges`,
      );
    }

    this.logSuccess(
      `Seeded ${totalNodes} topology nodes + ${totalEdges} edges across ${clusters.length} clusters`,
    );
  }

  private nodeId(clusterId: string, n: NodeSpec): string {
    return `${clusterId}:${n.namespace}:${n.kind}:${n.name}`;
  }

  /** Synthesize a realistic resource graph (workload tiers + policies). */
  private buildGraph(clusterId: string): {
    nodes: NodeSpec[];
    edges: EdgeSpec[];
  } {
    const nodes: NodeSpec[] = [];
    const edges: EdgeSpec[] = [];
    const id = (n: NodeSpec) => this.nodeId(clusterId, n);
    const add = (n: NodeSpec): string => {
      nodes.push(n);
      return id(n);
    };

    for (const [namespace, workloads] of Object.entries(NAMESPACE_WORKLOADS)) {
      // Per-namespace shared config resources
      const cm = add({
        namespace,
        kind: "ConfigMap",
        name: `${namespace}-config`,
        status: "healthy",
        data: { keys: 6 },
      });
      // Per-namespace NetworkPolicy (protects workloads)
      const np = add({
        namespace,
        kind: "NetworkPolicy",
        name: `${namespace}-default-deny`,
        status: "healthy",
        data: {
          policyTypes: ["Ingress", "Egress"],
          podSelector: "app: *",
        },
      });

      workloads.forEach((wl, idx) => {
        const degraded = idx === workloads.length - 1 && namespace === "production";
        const replicas = 3;
        const ready = degraded ? 2 : 3;
        const status: Health = degraded ? "degraded" : "healthy";

        const deploy = add({
          namespace,
          kind: "Deployment",
          name: wl,
          status,
          data: {
            labels: { app: wl },
            replicas: { desired: replicas, ready, available: ready },
          },
        });
        const rs = add({
          namespace,
          kind: "ReplicaSet",
          name: `${wl}-7f9c8d`,
          status,
          data: { replicas: { desired: replicas, ready } },
        });
        edges.push({ source: deploy, target: rs, type: "manages" });

        const podIds: string[] = [];
        for (let p = 0; p < replicas; p++) {
          const podHealthy = !(degraded && p === replicas - 1);
          const pod = add({
            namespace,
            kind: "Pod",
            name: `${wl}-7f9c8d-${randSuffix()}`,
            status: podHealthy ? "healthy" : "unhealthy",
            data: {
              node: `ip-10-0-${p}-11.internal`,
              restarts: podHealthy ? 0 : 4,
              phase: podHealthy ? "Running" : "CrashLoopBackOff",
            },
          });
          podIds.push(pod);
          edges.push({ source: rs, target: pod, type: "manages" });
          edges.push({ source: pod, target: cm, type: "uses", label: "config" });
          // NetworkPolicy verdict on ingress to the pod
          edges.push({
            source: np,
            target: pod,
            type: "protects",
            policyEffect: podHealthy ? "allowed" : "blocked",
          });
        }

        // Service exposes the workload's pods
        const svc = add({
          namespace,
          kind: "Service",
          name: `${wl}-svc`,
          status,
          data: { type: "ClusterIP", ports: [80, 443] },
        });
        for (const pod of podIds) {
          edges.push({ source: svc, target: pod, type: "exposes" });
        }
      });
    }

    // Ingress in ingress-nginx routes to the two production edge services
    const ingress = add({
      namespace: "ingress-nginx",
      kind: "Ingress",
      name: "public-ingress",
      status: "healthy",
      data: { host: "app.telemetryflow.id", tls: true },
    });
    for (const svcName of ["api-gateway-svc", "web-frontend-svc"]) {
      edges.push({
        source: ingress,
        target: `${clusterId}:production:Service:${svcName}`,
        type: "routes-to",
        label: "/",
      });
    }

    return { nodes, edges };
  }

  /** Resolve cluster inventory from PostgreSQL (TELEMETRIDATA org). */
  private async resolveClusters(): Promise<ClusterRow[]> {
    const { DataSource } = await import("typeorm");
    const pg = new DataSource({
      type: "postgres",
      host: process.env.POSTGRES_HOST || "localhost",
      port: parseInt(process.env.POSTGRES_PORT || "5432"),
      username: process.env.POSTGRES_USERNAME || "postgres",
      password: process.env.POSTGRES_PASSWORD || "postgres",
      database: process.env.POSTGRES_DB || "telemetryflow_db",
    });
    try {
      await pg.initialize();
      return await pg.query<ClusterRow[]>(
        `SELECT c.id, c.name, c.region, c.organization_id::text AS organization_id
         FROM kubernetes_clusters c
         JOIN organizations o ON o.organization_id = c.organization_id
         WHERE o.code = 'TELEMETRIDATA' AND c.deleted_at IS NULL
         ORDER BY c.created_at ASC`,
      );
    } catch {
      return [];
    } finally {
      if (pg.isInitialized) await pg.destroy();
    }
  }
}

function randSuffix(): string {
  return Math.random().toString(36).slice(2, 7);
}
