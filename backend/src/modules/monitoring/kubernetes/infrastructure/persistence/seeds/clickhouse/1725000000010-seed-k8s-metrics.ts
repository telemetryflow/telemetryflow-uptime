/**
 * Kubernetes Metrics Seed (ClickHouse): 24h of demo series for the K8s pages.
 *
 * Reads the cluster inventory created by the PG KubernetesClustersSeed
 * (run with SEED_ONLY_MODULES=monitoring-kubernetes first) and generates
 * series for the metric catalog consumed by the kubernetes handlers
 * (overview, nodes, pods, deployments, api-server, coredns).
 *
 * Guarded by TELEMETRYFLOW_USE_MOCK=true (dev/demo only).
 */

import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseSeed } from "../../../../../../../database/shared/BaseClickHouseSeed";

interface ClusterRow {
  id: string;
  name: string;
  region: string;
  organization_id: string;
}

const NODE_METRICS: Array<[string, number, number]> = [
  // metric_name, base, jitter%
  ["k8s.node.cpu.usage", 42, 30],
  ["k8s.node.memory.usage", 61, 15],
  ["k8s.node.filesystem.usage", 55, 5],
  ["k8s.node.network.io", 12_000_000, 40],
  ["k8s.node.pods.running", 11, 10],
  ["k8s.node.condition", 1, 0],
];

const POD_METRICS: Array<[string, number, number]> = [
  ["k8s.pod.container.cpu_usage", 120, 45],
  ["k8s.pod.container.memory_usage", 256 * 1024 * 1024, 25],
  ["k8s.pod.network.io", 900_000, 50],
  ["k8s.pod.restarts", 0, 0],
  ["k8s.pod.status.phase", 1, 0],
];

const DEPLOY_METRICS: Array<[string, number, number]> = [
  ["k8s.deployment.replicas.desired", 3, 0],
  ["k8s.deployment.replicas.ready", 3, 5],
  ["k8s.deployment.replicas.available", 3, 5],
  ["k8s.deployment.replicas.updated", 3, 0],
  ["k8s.deployment.replicas.unavailable", 0, 0],
];

const APISERVER_METRICS: Array<[string, number, number]> = [
  ["k8s.apiserver.requests_per_sec", 240, 35],
  ["k8s.apiserver.latency_ms", 18, 40],
  ["k8s.apiserver.error_rate", 0.4, 60],
  ["k8s.apiserver.cpu_usage", 1.8, 30],
  ["k8s.apiserver.memory_usage", 900 * 1024 * 1024, 10],
  ["k8s.apiserver.work_queue_depth", 40, 50],
  ["k8s.apiserver.health", 1, 0],
];

const COREDNS_METRICS: Array<[string, number, number]> = [
  ["k8s.coredns.requests_per_sec", 95, 30],
  ["k8s.coredns.cache_hit_rate", 92, 4],
  ["k8s.coredns.duration_ms", 2.1, 25],
  ["k8s.coredns.error_rate", 0.2, 50],
  ["k8s.coredns.cpu_usage", 0.35, 25],
  ["k8s.coredns.memory_usage", 60 * 1024 * 1024, 8],
  ["k8s.coredns.health", 1, 0],
];

const NAMESPACES = [
  "default",
  "kube-system",
  "monitoring",
  "ingress-nginx",
  "production",
];

const WORKLOADS = [
  "tfo-backend",
  "tfo-viz",
  "tfo-collector",
  "tfo-agent",
  "postgres",
  "clickhouse",
  "nats",
  "valkey",
];

export class SeedK8sMetrics1725000000010 extends BaseClickHouseSeed {
  name = "SeedK8sMetrics1725000000010";
  moduleName = "monitoring-kubernetes";
  order = 10;
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    if (!this.demoSeedEnabled()) {
      this.logSkip("demo seeding disabled (set TELEMETRYFLOW_USE_MOCK=true or SEED_DEMO_DATA=true) — real agents populate these");
      return;
    }

    const clusters = await this.resolveClusters();
    if (!clusters.length) {
      this.logError("No kubernetes_clusters in PostgreSQL — run the PG KubernetesClustersSeed first");
      return;
    }

    const hasData = await this.hasRecords(client, database, "kubernetes_metrics");
    if (hasData) {
      this.logSkip("kubernetes_metrics already has rows");
      return;
    }

    const now = Date.now();
    const DAY = 24 * 60 * 60 * 1000;
    let total = 0;

    for (const cluster of clusters) {
      const records: Record<string, unknown>[] = [];
      const orgId = cluster.organization_id;
      const base = {
        cluster_id: cluster.id,
        organization_id: orgId,
        workspace_id: "",
        tenant_id: "",
        labels: {},
        ingestion_source: "seed",
      };

      const push = (
        when: number,
        resource_type: string,
        resource_name: string,
        namespace: string,
        metric: string,
        value: number,
        labels: Record<string, string> = {},
      ) => {
        records.push({
          ...base,
          timestamp: new Date(when).toISOString(),
          resource_type,
          resource_name,
          namespace,
          metric_name: metric,
          value: Math.max(0, Math.round(value * 1000) / 1000),
          labels,
        });
      };

      // ── 24h @ 5m: nodes (3 per cluster) ──────────────────────────────────
      for (let n = 0; n < 3; n++) {
        const nodeName = `ip-10-0-${n}-${cluster.name.includes("eu") ? "42" : "11"}-${n}.internal`;
        for (let t = 0; t < 288; t++) {
          const when = now - (288 - t) * 5 * 60 * 1000;
          const hourOfDay = new Date(when).getUTCHours();
          const diurnal = hourOfDay >= 8 && hourOfDay <= 18 ? 1.25 : 0.8;
          for (const [metric, baseV, jitter] of NODE_METRICS) {
            const noise = 1 + ((Math.random() - 0.5) * jitter) / 100;
            push(when, "node", nodeName, "", metric, baseV * diurnal * noise, {
              region: cluster.region,
            });
          }
        }
      }

      // ── 24h @ 5m: pods (2 per workload across namespaces) ────────────────
      const podStep = 15 * 60 * 1000; // 15m to bound volume
      for (let t = 0; t < 96; t++) {
        const when = now - (96 - t) * podStep;
        const hourOfDay = new Date(when).getUTCHours();
        const diurnal = hourOfDay >= 8 && hourOfDay <= 18 ? 1.2 : 0.85;
        for (const ns of NAMESPACES.slice(0, 3)) {
          for (const wl of WORKLOADS.slice(0, 4)) {
            for (const [metric, baseV, jitter] of POD_METRICS) {
              const noise = 1 + ((Math.random() - 0.5) * jitter) / 100;
              push(when, "pod", `${wl}-7f9c${Math.floor(Math.random() * 9)}-${wl.slice(0, 3)}${n5()}`, ns, metric, baseV * diurnal * noise, {
                workload: wl,
              });
            }
          }
        }
      }

      // ── 24h @ 15m: deployments ────────────────────────────────────────────
      for (let t = 0; t < 96; t++) {
        const when = now - (96 - t) * podStep;
        for (const ns of NAMESPACES.slice(0, 3)) {
          for (const wl of WORKLOADS.slice(0, 4)) {
            for (const [metric, baseV, jitter] of DEPLOY_METRICS) {
              const noise = 1 + ((Math.random() - 0.5) * jitter) / 100;
              push(when, "deployment", wl, ns, metric, baseV * noise, {
                workload: wl,
              });
            }
          }
        }
      }

      // ── 24h @ 5m: apiserver + coredns (resource_type cluster-component) ──
      for (let t = 0; t < 288; t++) {
        const when = now - (288 - t) * 5 * 60 * 1000;
        const hourOfDay = new Date(when).getUTCHours();
        const diurnal = hourOfDay >= 8 && hourOfDay <= 18 ? 1.3 : 0.7;
        for (const [metric, baseV, jitter] of APISERVER_METRICS) {
          const noise = 1 + ((Math.random() - 0.5) * jitter) / 100;
          push(when, "apiserver", "kube-apiserver", "kube-system", metric, baseV * diurnal * noise);
        }
        for (const [metric, baseV, jitter] of COREDNS_METRICS) {
          const noise = 1 + ((Math.random() - 0.5) * jitter) / 100;
          push(when, "coredns", "coredns", "kube-system", metric, baseV * diurnal * noise);
        }
      }

      // ── 24h @ 15m: namespace aggregate ────────────────────────────────────
      for (let t = 0; t < 96; t++) {
        const when = now - (96 - t) * podStep;
        for (const ns of NAMESPACES) {
          push(when, "namespace", ns, ns, "k8s.namespace.deployment.count", 3 + Math.floor(Math.random() * 5));
          push(when, "namespace", ns, ns, "k8s.namespace.network.io", 4_000_000 * (1 + Math.random()));
          push(when, "namespace", ns, ns, "k8s.namespace.pod.count", 8 + Math.floor(Math.random() * 12));
        }
      }

      const batchSize = 5000;
      for (let i = 0; i < records.length; i += batchSize) {
        await this.insertBatch(client, database, "kubernetes_metrics", records.slice(i, i + batchSize));
      }
      total += records.length;
      this.logSuccess(`Cluster ${cluster.name}: ${records.length} metric points`);
    }

    this.logSuccess(`Seeded ${total} kubernetes_metrics points across ${clusters.length} clusters (24h)`);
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

function n5(): string {
  return Math.random().toString(36).slice(2, 7);
}
