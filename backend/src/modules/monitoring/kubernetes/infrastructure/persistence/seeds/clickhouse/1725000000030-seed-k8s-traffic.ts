/**
 * Kubernetes Traffic Seed (ClickHouse): 24h of service-to-service traffic for
 * the Traffic Analysis / Service Traffic Map pages.
 *
 * The read path (TrafficFlowRepository) queries the pre-aggregated rollups
 * db_k8s_traffic_flows_1m / _1h directly (they are plain SummingMergeTree
 * tables, NOT materialized views — inserting raw flows does NOT populate them),
 * plus raw db_k8s_traffic_flows for L7 top-paths, and db_k8s_traffic_dns /
 * _drops for the DNS + drops panels. This seed therefore writes all five:
 *   • flows_1m / flows_1h : full per-bucket aggregates (bytes, requests, errors, latency)
 *   • flows (raw)         : sampled L7 rows carrying http_path/method/status
 *   • dns / drops         : per-bucket query + drop stats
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

interface FlowPair {
  src: string;
  srcNs: string;
  dst: string;
  dstNs: string;
  protocol: string;
  port: number;
  l7: string;
  rps: number; // baseline requests/min
  bytes: number; // baseline bytes/min each direction
  errPct: number; // 0..1 baseline error fraction
  latency: number; // baseline ms
  paths?: Array<[string, string]>; // [method, path]
}

const PAIRS: FlowPair[] = [
  { src: "web-frontend", srcNs: "production", dst: "api-gateway", dstNs: "production", protocol: "TCP", port: 443, l7: "http", rps: 950, bytes: 2_400_000, errPct: 0.012, latency: 42, paths: [["GET", "/"], ["GET", "/dashboard"], ["POST", "/api/login"]] },
  { src: "api-gateway", srcNs: "production", dst: "auth-service", dstNs: "production", protocol: "TCP", port: 8080, l7: "http", rps: 420, bytes: 480_000, errPct: 0.004, latency: 18, paths: [["POST", "/verify"], ["POST", "/token"]] },
  { src: "api-gateway", srcNs: "production", dst: "user-service", dstNs: "production", protocol: "TCP", port: 8080, l7: "http", rps: 680, bytes: 1_100_000, errPct: 0.006, latency: 24, paths: [["GET", "/users"], ["GET", "/users/{id}"], ["PATCH", "/users/{id}"]] },
  { src: "user-service", srcNs: "production", dst: "postgres", dstNs: "production", protocol: "TCP", port: 5432, l7: "", rps: 540, bytes: 820_000, errPct: 0.001, latency: 6 },
  { src: "auth-service", srcNs: "production", dst: "valkey", dstNs: "production", protocol: "TCP", port: 6379, l7: "", rps: 900, bytes: 210_000, errPct: 0.0, latency: 2 },
  { src: "api-gateway", srcNs: "production", dst: "clickhouse", dstNs: "production", protocol: "TCP", port: 8123, l7: "http", rps: 130, bytes: 3_600_000, errPct: 0.02, latency: 88, paths: [["POST", "/?query=INSERT"], ["GET", "/?query=SELECT"]] },
  { src: "prometheus", srcNs: "monitoring", dst: "api-gateway", dstNs: "production", protocol: "TCP", port: 9090, l7: "http", rps: 60, bytes: 140_000, errPct: 0.0, latency: 12, paths: [["GET", "/metrics"]] },
  { src: "grafana", srcNs: "monitoring", dst: "prometheus", dstNs: "monitoring", protocol: "TCP", port: 9090, l7: "http", rps: 90, bytes: 320_000, errPct: 0.003, latency: 20, paths: [["POST", "/api/v1/query_range"]] },
  { src: "web-frontend", srcNs: "production", dst: "coredns", dstNs: "kube-system", protocol: "UDP", port: 53, l7: "dns", rps: 300, bytes: 60_000, errPct: 0.05, latency: 1 },
  { src: "nginx-ingress", srcNs: "ingress-nginx", dst: "web-frontend", dstNs: "production", protocol: "TCP", port: 80, l7: "http", rps: 1000, bytes: 2_800_000, errPct: 0.015, latency: 30, paths: [["GET", "/"], ["GET", "/assets/app.js"]] },
];

const DNS_QUERIES: Array<[string, string, number]> = [
  // query, rcode, nx_fraction
  ["api-gateway.production.svc.cluster.local", "NoError", 0],
  ["postgres.production.svc.cluster.local", "NoError", 0],
  ["prometheus.monitoring.svc.cluster.local", "NoError", 0],
  ["valkey.production.svc.cluster.local", "NoError", 0],
  ["legacy-billing.production.svc.cluster.local", "NXDomain", 1],
];

function two(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}
function fmtSecond(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}`;
}
function floorTo(ms: number, stepMs: number): number {
  return Math.floor(ms / stepMs) * stepMs;
}

export class SeedK8sTraffic1725000000030 extends BaseClickHouseSeed {
  name = "SeedK8sTraffic1725000000030";
  moduleName = "monitoring-kubernetes";
  order = 30;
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

    if (await this.hasRecords(client, database, "db_k8s_traffic_flows_1m")) {
      this.logSkip("db_k8s_traffic_flows_1m already has rows");
      return;
    }

    const now = Date.now();
    const MIN = 60 * 1000;
    const HOUR = 60 * MIN;
    const windowMs = 24 * HOUR;
    const start = now - windowMs;

    for (const cluster of clusters) {
      const orgId = cluster.organization_id;
      const cid = cluster.id;

      const min1: Record<string, unknown>[] = [];
      const hour1Acc = new Map<string, Record<string, number>>();
      const rawFlows: Record<string, unknown>[] = [];
      const dnsRows: Record<string, unknown>[] = [];
      const dropRows: Record<string, unknown>[] = [];

      // ── flows_1m : one bucket per minute per pair (full aggregates) ──────────
      for (let ts = floorTo(start, MIN); ts <= now; ts += MIN) {
        const hourOfDay = new Date(ts).getUTCHours();
        const diurnal = hourOfDay >= 8 && hourOfDay <= 18 ? 1.25 : 0.7;
        for (const p of PAIRS) {
          const noise = 1 + (Math.random() - 0.5) * 0.3;
          const flowCount = Math.max(1, Math.round(p.rps * diurnal * noise));
          const requestCount = p.l7 ? flowCount : 0;
          const errorCount = Math.round(requestCount * p.errPct * (0.5 + Math.random()));
          const bytesSent = Math.round(p.bytes * diurnal * noise);
          const bytesRecv = Math.round(bytesSent * (0.6 + Math.random() * 0.3));
          const latencyCount = p.l7 ? flowCount : 0;
          const latencySum = latencyCount * p.latency * (0.8 + Math.random() * 0.4);
          const periodMin = fmtSecond(ts);

          min1.push({
            period_start: periodMin,
            organization_id: orgId,
            cluster_id: cid,
            src_workload: p.src,
            dst_workload: p.dst,
            src_namespace: p.srcNs,
            dst_namespace: p.dstNs,
            port: p.port,
            protocol: p.protocol,
            l7_protocol: p.l7,
            flow_count: flowCount,
            bytes_sent: bytesSent,
            bytes_recv: bytesRecv,
            request_count: requestCount,
            error_count: errorCount,
            latency_sum: Math.round(latencySum),
            latency_count: latencyCount,
          });

          // roll the same numbers up into the hour bucket
          const hKey = [floorTo(ts, HOUR), p.src, p.dst, p.srcNs, p.dstNs, p.port, p.protocol, p.l7].join("|");
          const h = hour1Acc.get(hKey);
          if (h) {
            h.flow_count += flowCount;
            h.bytes_sent += bytesSent;
            h.bytes_recv += bytesRecv;
            h.request_count += requestCount;
            h.error_count += errorCount;
            h.latency_sum += latencySum;
            h.latency_count += latencyCount;
          } else {
            hour1Acc.set(hKey, {
              period: floorTo(ts, HOUR),
              flow_count: flowCount,
              bytes_sent: bytesSent,
              bytes_recv: bytesRecv,
              request_count: requestCount,
              error_count: errorCount,
              latency_sum: latencySum,
              latency_count: latencyCount,
            });
          }
        }
      }

      // ── flows_1h : from the accumulator ──────────────────────────────────────
      const hour1: Record<string, unknown>[] = [];
      for (const [key, h] of hour1Acc) {
        const [, src, dst, srcNs, dstNs, port, protocol, l7] = key.split("|");
        hour1.push({
          period_start: fmtSecond(h.period),
          organization_id: orgId,
          cluster_id: cid,
          src_workload: src,
          dst_workload: dst,
          src_namespace: srcNs,
          dst_namespace: dstNs,
          port: Number(port),
          protocol,
          l7_protocol: l7,
          flow_count: h.flow_count,
          bytes_sent: h.bytes_sent,
          bytes_recv: h.bytes_recv,
          request_count: h.request_count,
          error_count: h.error_count,
          latency_sum: Math.round(h.latency_sum),
          latency_count: h.latency_count,
        });
      }

      // ── raw flows : sampled every 5m per pair, carrying L7 path detail ───────
      for (let ts = floorTo(start, 5 * MIN); ts <= now; ts += 5 * MIN) {
        for (const p of PAIRS) {
          const samples = p.paths ?? [["", ""]];
          for (const [method, path] of samples) {
            const isErr = Math.random() < p.errPct * 3;
            rawFlows.push({
              timestamp: fmtSecond(ts),
              organization_id: orgId,
              tenant_id: "",
              cluster_id: cid,
              source: "seed",
              source_workload: p.src,
              source_namespace: p.srcNs,
              dest_workload: p.dst,
              dest_namespace: p.dstNs,
              protocol: p.protocol,
              port: p.port,
              l7_protocol: p.l7,
              http_method: method,
              http_path: path,
              http_status: p.l7 === "http" ? (isErr ? 503 : 200) : 0,
              bytes_sent: Math.round(p.bytes / 12),
              bytes_recv: Math.round(p.bytes / 20),
              packets: 8 + Math.floor(Math.random() * 40),
              verdict: isErr ? "dropped" : "forwarded",
              drop_reason: isErr ? "policy_denied" : "",
              latency_ms: p.latency * (0.8 + Math.random() * 0.6),
              sample_ratio: 1,
            });
            if (isErr) {
              dropRows.push({
                timestamp: fmtSecond(ts),
                organization_id: orgId,
                cluster_id: cid,
                source_workload: p.src,
                dest_workload: p.dst,
                reason: "policy_denied",
                count: 1 + Math.floor(Math.random() * 4),
              });
            }
          }
        }
      }

      // ── dns : one row per query per 15m bucket ───────────────────────────────
      for (let ts = floorTo(start, 15 * MIN); ts <= now; ts += 15 * MIN) {
        for (const [query, rcode, nxFrac] of DNS_QUERIES) {
          const count = 20 + Math.floor(Math.random() * 200);
          dnsRows.push({
            timestamp: fmtSecond(ts),
            organization_id: orgId,
            cluster_id: cid,
            query,
            rcode,
            count,
            avg_ttl: 30 + Math.floor(Math.random() * 30),
            nx_count: Math.round(count * nxFrac),
          });
        }
      }

      await this.insertBatched(client, database, "db_k8s_traffic_flows_1m", min1);
      await this.insertBatched(client, database, "db_k8s_traffic_flows_1h", hour1);
      await this.insertBatched(client, database, "db_k8s_traffic_flows", rawFlows);
      await this.insertBatched(client, database, "db_k8s_traffic_dns", dnsRows);
      await this.insertBatched(client, database, "db_k8s_traffic_drops", dropRows);

      this.logSuccess(
        `Cluster ${cluster.name}: ${min1.length} 1m + ${hour1.length} 1h + ${rawFlows.length} raw + ${dnsRows.length} dns + ${dropRows.length} drops`,
      );
    }
  }

  private async insertBatched(
    client: ClickHouseClient,
    database: string,
    table: string,
    rows: Record<string, unknown>[],
  ): Promise<void> {
    const batch = 5000;
    for (let i = 0; i < rows.length; i += batch) {
      await this.insertBatch(client, database, table, rows.slice(i, i + batch));
    }
  }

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
