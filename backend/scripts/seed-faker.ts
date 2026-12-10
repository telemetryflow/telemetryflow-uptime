/**
 * seed-faker.ts — Hyper-realistic FAKE data injector for UI/UX testing.
 *
 * OUTSIDE migrations & seeds: this script NEVER runs as part of platform
 * setup. It is a manual developer tool for exercising screens with
 * production-shaped data volume/variety.
 *
 * All generation logic lives in PURE, UNIT-TESTED modules under ./faker/
 * (see *.spec.ts — determinism, schema validity, realism properties).
 * This file is only the I/O runner: context → generators → ClickHouse/
 * Postgres inserts mapped 1:1 onto the REAL table columns (the server
 * skips unknown fields, so mis-mapped inserts fail silently — every
 * table mapping here is verified against the live schema).
 *
 * Usage:
 *   pnpm seed:faker                          # all modules, last 6h
 *   pnpm seed:faker -- --modules=logs,audit  # specific modules
 *   pnpm seed:faker -- --hours=24            # longer window
 *   pnpm seed:faker -- --org=<uuid>          # target org
 *   pnpm seed:faker -- --seed=42             # reproducible run
 */
import "dotenv/config";
import { createClient, ClickHouseClient } from "@clickhouse/client";
import * as pg from "pg";

import {
  makeContext,
  generateLogs,
  generateMetrics,
  generateTraces,
  generateAudit,
  generateVms,
  generateUptime,
  generateKubernetes,
  generateNetwork,
  generateDatabase,
  type FakerContext,
} from "./faker";

/* ── CLI ─────────────────────────────────────────────────────────────── */
const argv = process.argv.slice(2);
const flag = (name: string, def?: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
};
const HOURS = Number(flag("hours", "6"));
const SEED = Number(flag("seed", "20260814"));
const ALL_MODULES = ["logs", "metrics", "traces", "audit", "vms", "uptime", "kubernetes", "network", "database"];
const MODULES = (flag("modules", ALL_MODULES.join(",")) || "")
  .split(",")
  .map((m) => m.trim())
  .filter((m) => ALL_MODULES.includes(m));
const ORG_ID_OVERRIDE = flag("org");

/* ── Env ─────────────────────────────────────────────────────────────── */
const CH_HOST = `http://${process.env.CLICKHOUSE_HOST || "localhost"}:${process.env.CLICKHOUSE_HTTP_PORT || process.env.CLICKHOUSE_PORT || 8123}`;
const CH_DB = process.env.CLICKHOUSE_DB || "telemetryflow_db";
const CH_USER = process.env.CLICKHOUSE_USER || "default";
const CH_PASSWORD = process.env.CLICKHOUSE_PASSWORD || "";
const PG = {
  host: process.env.DATABASE_HOST || "localhost",
  port: Number(process.env.DATABASE_PORT || 5432),
  database: process.env.DATABASE_NAME || "telemetryflow_db",
  user: process.env.DATABASE_USERNAME || "postgres",
  // Platform convention: POSTGRES_PASSWORD (same as app.module.ts +
  // seed-runner). DATABASE_PASSWORD kept as an override for parity with
  // the other DATABASE_* vars.
  password:
    process.env.DATABASE_PASSWORD ||
    process.env.POSTGRES_PASSWORD ||
    "postgres",
};

const ch: ClickHouseClient = createClient({
  url: CH_HOST,
  username: CH_USER,
  password: CH_PASSWORD,
  database: CH_DB,
});

async function chInsert(table: string, rows: Record<string, unknown>[]): Promise<void> {
  if (rows.length === 0) return;
  // wait_for_async_insert guarantees insert errors surface HERE instead of
  // being lost server-side (the old runner silently dropped bad rows).
  await ch.insert({
    table,
    values: rows,
    format: "JSONEachRow",
    clickhouse_settings: { wait_for_async_insert: 1, async_insert: 1 },
  });
}

/* ── Main ────────────────────────────────────────────────────────────── */
async function main() {
  console.log("🧪 TelemetryFlow FAKER data injector (hyper-realistic, unit-tested generators)");
  console.log(`   window: last ${HOURS}h · seed: ${SEED} · modules: ${MODULES.join(", ") || "(none)"}`);

  const pgPool = new pg.Pool(PG);
  const pgClient = await pgPool.connect();

  let orgId = ORG_ID_OVERRIDE || "";
  if (!orgId) {
    const res = await pgClient.query<{ id: string }>(
      "SELECT organization_id FROM organizations WHERE deleted_at IS NULL ORDER BY created_at LIMIT 1",
    );
    orgId = res.rows[0]?.organization_id;
  }
  if (!orgId) throw new Error("No organization found — pass --org=<uuid>");
  console.log(`   org: ${orgId}`);

  const now = Date.now();
  const ctx: FakerContext = makeContext({
    orgId,
    from: now - HOURS * 3600_000,
    now,
    seed: SEED,
    hours: HOURS,
  });
  if (ctx.incidents.length > 0) {
    for (const i of ctx.incidents) {
      console.log(`   ⚡ incident: ${i.service} ${i.severity} ${new Date(i.from).toISOString().slice(11, 16)}–${new Date(i.to).toISOString().slice(11, 16)}`);
    }
  } else {
    console.log("   ⚡ incident: none this window");
  }

  try {
    for (const m of MODULES) {
      await runModule(m, ctx, pgClient);
    }
  } finally {
    pgClient.release();
    await pgPool.end();
    await ch.close();
  }
  console.log("\n✅ Faker injection complete.");
}

async function runModule(m: string, ctx: FakerContext, db: pg.PoolClient): Promise<void> {
  switch (m) {
    case "logs": {
      const rows = generateLogs(ctx);
      await chInsert("logs", rows as unknown as Record<string, unknown>[]);
      console.log(`[faker:logs] ${rows.length} rows`);
      return;
    }
    case "metrics": {
      // CH `metrics` real columns: metric_type Enum8 + resource_attributes
      // + metric_attributes Maps + unit — NOT a generic `attributes` column.
      const generated = generateMetrics(ctx);
      const rows = generated.map((r) => ({
        timestamp: r.timestamp,
        metric_name: r.metric_name,
        metric_type: r.metric_name === "http.requests.total" || r.metric_name.startsWith("network.")
          ? "counter"
          : "gauge",
        value: r.value,
        service_name: r.service_name,
        organization_id: ctx.orgId,
        resource_attributes: { "service.name": r.service_name, host: r.service_name },
        metric_attributes: { host: r.attributes.host, instance: r.attributes.instance },
        unit: r.metric_name.includes("bytes") ? "bytes" : r.metric_name.includes("percent") || r.metric_name.includes("usage") ? "percent" : "",
      }));
      await chInsert("metrics", rows);
      console.log(`[faker:metrics] ${rows.length} rows (${ctx.hosts.slice(0, 8).length} hosts × 6 metrics × ${ctx.buckets + 1} points)`);
      return;
    }
    case "traces": {
      const rows = generateTraces(ctx);
      await chInsert("traces", rows as unknown as Record<string, unknown>[]);
      console.log(`[faker:traces] ${rows.length} spans`);
      return;
    }
    case "audit": {
      const rows = generateAudit(ctx);
      await chInsert("audit_logs", rows as unknown as Record<string, unknown>[]);
      console.log(`[faker:audit] ${rows.length} events`);
      return;
    }
    case "vms": {
      const rows = generateVms(ctx);
      let n = 0;
      for (const r of rows) {
        const res = await db.query(
          `INSERT INTO virtual_machines (id, name, hostname, ip_addresses, status, provider, instance_type, region, cpu_cores, memory_gb, disk_gb, host_id, organization_id, os_name, os_type, os_version)
           VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) ON CONFLICT (id) DO NOTHING`,
          [r.id, r.name, r.hostname, r.ip_addresses, r.status, r.provider, r.instance_type, r.region, r.cpu_cores, r.memory_gb, r.disk_gb, r.host_id, r.organization_id, r.os_name, r.os_type, r.os_version],
        );
        n += res.rowCount ?? 0;
      }
      console.log(`[faker:vms] ${n} VM rows (fleet-consistent with metrics/logs hosts)`);
      return;
    }
    case "uptime": {
      const { monitors, checks } = generateUptime(ctx);
      let n = 0;
      const nameOf = new Map(monitors.map((m2) => [m2.id, m2.name]));
      const typeOf = new Map(monitors.map((m2) => [m2.id, m2.type]));
      for (const m2 of monitors) {
        const res = await db.query(
          `INSERT INTO uptime_monitors (id, organization_id, name, url, type, interval, timeout, is_active, is_paused, next_check_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,true,false,now()) ON CONFLICT (id) DO NOTHING`,
          [m2.id, m2.organization_id, m2.name, m2.url, m2.type, m2.interval, m2.timeout],
        );
        n += res.rowCount ?? 0;
      }
      // CH uptime_checks real columns: checked_at, monitor_name,
      // response_time, ip_address, region, ssl_days_remaining.
      const chRows = checks.map((c) => ({
        checked_at: c.timestamp,
        monitor_id: c.monitor_id,
        monitor_name: nameOf.get(c.monitor_id) ?? "monitor",
        status: c.status,
        status_code: c.status_code ?? 0,
        response_time: c.response_time_ms,
        ip_address: `10.${Math.floor(ctx.rng() * 200)}.${Math.floor(ctx.rng() * 250)}.${Math.floor(1 + ctx.rng() * 250)}`,
        region: "ap-southeast-1",
        error_message: c.error_message,
        ssl_days_remaining: typeOf.get(c.monitor_id) === "https" ? 60 : 0,
        organization_id: ctx.orgId,
      }));
      await chInsert("uptime_checks", chRows);
      console.log(`[faker:uptime] ${n} monitors + ${chRows.length} checks`);
      return;
    }
    case "kubernetes": {
      const b = generateKubernetes(ctx);
      for (const c of b.clusters) {
        await db.query(
          `INSERT INTO kubernetes_clusters (id, organization_id, name, display_name, provider, region, status, node_count, labels, annotations)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb) ON CONFLICT (id) DO NOTHING`,
          [c.id, c.organization_id, c.name, c.display_name, c.provider, c.region, c.status, c.node_count, c.labels, c.annotations],
        );
      }
      for (const n of b.nodes) {
        await db.query(
          `INSERT INTO kubernetes_nodes (id, cluster_id, name, status, kubernetes_version, os_image, cpu_capacity, memory_capacity)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING`,
          [n.id, n.cluster_id, n.name, n.status, n.kubernetes_version, n.os_image, n.cpu_capacity, n.memory_capacity],
        );
      }
      for (const ns of b.namespaces) {
        await db.query(
          `INSERT INTO kubernetes_namespaces (id, cluster_id, name, status) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING`,
          [ns.id, ns.cluster_id, ns.name, ns.status],
        );
      }
      for (const d of b.deployments) {
        await db.query(
          `INSERT INTO kubernetes_deployments (id, cluster_id, namespace_id, name, replicas, ready_replicas, available_replicas, strategy, organization_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9) ON CONFLICT (id) DO NOTHING`,
          [d.id, d.cluster_id, d.namespace_id, d.name, d.replicas, d.ready_replicas, d.available_replicas, d.strategy, d.organization_id],
        );
      }
      for (const p of b.pods) {
        await db.query(
          `INSERT INTO kubernetes_pods (id, cluster_id, namespace_id, node_id, name, phase, restart_count)
           VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING`,
          [p.id, p.cluster_id, p.namespace_id, p.node_id, p.name, p.phase, p.restart_count],
        );
      }
      const chRows = b.metrics.map((r) => ({ ...r, organization_id: ctx.orgId }));
      await chInsert("kubernetes_metrics", chRows as unknown as Record<string, unknown>[]);
      console.log(`[faker:kubernetes] ${b.clusters.length} clusters + ${b.nodes.length} nodes + ${b.namespaces.length} namespaces + ${b.deployments.length} deployments + ${b.pods.length} pods + ${chRows.length} metric points`);
      return;
    }
    case "network": {
      const b = generateNetwork(ctx);
      for (const n of b.nodes) {
        await db.query(
          `INSERT INTO network_map_nodes (id, organization_id, name, type, status, ip_address, hostname, tags, metadata)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb) ON CONFLICT (id) DO NOTHING`,
          [n.id, n.organization_id, n.name, n.type, n.status, n.ip_address, n.hostname, n.tags, n.metadata],
        );
      }
      let connCount = 0;
      for (const c of b.connections) {
        const res = await db.query(
          `INSERT INTO network_map_connections (id, organization_id, source_node_id, target_node_id, type, status, bandwidth, latency, packet_loss)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (id) DO NOTHING`,
          [c.id, c.organization_id, c.source_node_id, c.target_node_id, c.type, c.status, c.bandwidth, c.latency, c.packet_loss],
        );
        connCount += res.rowCount ?? 0;
      }
      // CH network_map_flows real columns: client/server split, sent/received
      // bytes+packets, rtt_ms, is_external, country_code, cloud_provider.
      const ipOf = new Map(b.nodes.map((n) => [n.id, n.ip_address]));
      const countryOf = new Map(b.nodes.map((n) => [n.id, JSON.parse(n.tags).country as string]));
      const cloudOf = new Map(b.nodes.map((n) => [n.id, JSON.parse(n.metadata).cloud_provider as string]));
      const chRows = b.flows.map((f) => {
        const uplinkShare = 0.4 + ctx.rng() * 0.2;
        const bytesSent = Math.round(f.bytes * uplinkShare);
        const bytesRecv = f.bytes - bytesSent;
        const packets = Math.max(1, f.packets);
        return {
          id: crypto.randomUUID(),
          client_node_id: f.source_node_id,
          client_ip: ipOf.get(f.source_node_id) ?? "0.0.0.0",
          client_service: "",
          client_port: 30000 + Math.floor(ctx.rng() * 20000),
          server_node_id: f.target_node_id,
          server_ip: ipOf.get(f.target_node_id) ?? "0.0.0.0",
          server_service: "",
          server_port: f.protocol === "https" ? 443 : f.protocol === "http" ? 80 : 8080,
          protocol: f.protocol,
          bytes_sent: bytesSent,
          bytes_received: bytesRecv,
          packets_sent: Math.max(1, Math.round(packets * uplinkShare)),
          packets_received: Math.max(1, packets - Math.round(packets * uplinkShare)),
          retransmits: ctx.rng() < 0.1 ? 1 + Math.floor(ctx.rng() * 5) : 0,
          rtt_ms: Math.round((5 + ctx.rng() * 90) * 10) / 10,
          is_external: 0,
          country_code: countryOf.get(f.target_node_id) ?? "ID",
          cloud_provider: cloudOf.get(f.target_node_id) ?? "aws",
          asn: "AS0",
          source: "faker",
          timestamp: f.timestamp,
          organization_id: ctx.orgId,
        };
      });
      await chInsert("network_map_flows", chRows);
      console.log(`[faker:network] ${b.nodes.length} nodes + ${connCount} connections + ${chRows.length} flows`);
      return;
    }
    case "database": {
      const b = generateDatabase(ctx);
      let instCount = 0;
      for (const i of b.instances) {
        const res = await db.query(
          `INSERT INTO database_instances (id, organization_id, name, display_name, type, host, port, status, database_name, last_seen_at, tags)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now(),$10::jsonb)
           ON CONFLICT (organization_id, host, port, database_name, type) DO NOTHING`,
          [i.id, i.organization_id, i.name, i.display_name, i.type, i.host, i.port, i.status, i.database_name, i.tags],
        );
        instCount += res.rowCount ?? 0;
      }
      // Per-engine CH tables have DIFFERENT schemas — map each QAN row to
      // its engine's real columns (old runner wrote unknown columns that
      // the server silently skipped).
      const qanByTable: Record<string, Record<string, unknown>[]> = {};
      const metricByTable: Record<string, Record<string, unknown>[]> = {};
      b.qan.forEach((q, idx) => {
        const table = b.qanTables[idx];
        const rows = (qanByTable[table] ??= []);
        if (table === "db_mysql_queries") {
          rows.push({
            timestamp: q.timestamp,
            organization_id: q.organization_id,
            instance_id: q.instance_id,
            digest: q.digest,
            digest_text: q.digest_text,
            schema_name: q.schema_name,
            calls: q.calls,
            total_time_us: q.total_time_us,
            avg_time_us: q.avg_time_us,
            max_time_us: q.max_time_us,
            rows_sent: q.rows_sent,
            rows_examined: q.rows_examined,
            tmp_disk_tables: q.tmp_disk_tables,
            no_index_used: q.no_index_used ? 1 : 0,
            first_seen: q.timestamp,
            last_seen: q.timestamp,
          });
        } else if (table === "db_postgresql_queries") {
          const mean = q.avg_time_us / 1000;
          rows.push({
            timestamp: q.timestamp,
            organization_id: q.organization_id,
            instance_id: q.instance_id,
            dbname: q.schema_name,
            queryid: Math.floor(ctx.rng() * 2 ** 40),
            fingerprint: q.digest,
            query_text: q.digest_text,
            usename: "telemetryflow_app",
            calls: q.calls,
            total_exec_time_ms: q.total_time_us / 1000,
            min_exec_time_ms: Math.max(0.01, mean / (1 + ctx.rng() * 2)),
            max_exec_time_ms: q.max_time_us / 1000,
            mean_exec_time_ms: mean,
            stddev_exec_time_ms: mean * 0.2,
            rows: q.rows_sent,
            shared_blks_hit: q.rows_examined > 1000 ? Math.floor(q.rows_examined * 0.98) : q.rows_examined,
            shared_blks_read: q.no_index_used ? Math.floor(q.rows_examined * 0.4) : Math.floor(q.rows_examined * 0.02),
            shared_blks_dirtied: 0,
            shared_blks_written: 0,
          });
        } else {
          // db_clickhouse_queries
          rows.push({
            timestamp: q.timestamp,
            organization_id: q.organization_id,
            instance_id: q.instance_id,
            query_id: q.digest,
            query_fingerprint: q.digest,
            query_kind: q.digest_text.startsWith("SELECT") ? "Select" : "Other",
            query_duration_ms: Math.round(q.avg_time_us / 1000),
            read_rows: q.rows_examined,
            read_bytes: q.rows_examined * 128,
            written_rows: 0,
            written_bytes: 0,
            result_rows: q.rows_sent,
            result_bytes: q.rows_sent * 64,
            memory_usage: 1e8 + Math.floor(ctx.rng() * 4e8),
            peak_memory_usage: 2e8 + Math.floor(ctx.rng() * 6e8),
            thread_count: 1 + Math.floor(ctx.rng() * 8),
            user: "default",
            client_hostname: "app.internal",
            databases: ["telemetryflow_db"],
            tables: ["logs", "metrics", "traces"],
            is_initial_query: 1,
            exception: "",
            exception_code: 0,
            normalized_query: q.digest_text,
          });
        }
      });
      b.metrics.forEach((mm, idx) => {
        const table = b.metricTables[idx];
        const rows = (metricByTable[table] ??= []);
        if (table === "db_postgresql_metrics") {
          rows.push({
            timestamp: mm.timestamp,
            organization_id: mm.organization_id,
            instance_id: mm.instance_id,
            instance_host: mm.labels.instance,
            dbname: "telemetryflow_db",
            metric_name: mm.metric_name,
            value: mm.value,
            labels: mm.labels,
          });
        } else if (table === "db_mysql_metrics") {
          rows.push({
            timestamp: mm.timestamp,
            organization_id: mm.organization_id,
            instance_id: mm.instance_id,
            metric_name: mm.metric_name,
            metric_value: mm.value,
            metric_type: "gauge",
          });
        } else {
          rows.push({
            timestamp: mm.timestamp,
            organization_id: mm.organization_id,
            instance_id: mm.instance_id,
            cluster_name: "production",
            shard_num: 1,
            replica_name: "replica1",
            host: mm.labels.instance,
            metric_name: mm.metric_name,
            metric_value: mm.value,
            metric_type: "gauge",
          });
        }
      });
      for (const [table, rows] of Object.entries(qanByTable)) await chInsert(table, rows);
      for (const [table, rows] of Object.entries(metricByTable)) await chInsert(table, rows);
      const qanTotal = Object.values(qanByTable).reduce((s, r) => s + r.length, 0);
      const metricTotal = Object.values(metricByTable).reduce((s, r) => s + r.length, 0);
      console.log(`[faker:database] ${instCount} instances + ${qanTotal} QAN digests (per-engine schemas) + ${metricTotal} metric points`);
      return;
    }
  }
}

main().catch((err) => {
  console.error("FATAL:", err);
  process.exit(1);
});
