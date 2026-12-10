/**
 * QAN Metrics Seed (ClickHouse): demo query-analytics rows for the QAN UI.
 *
 * Duplicates the primary-org dataset to EVERY organization defined in the
 * GLOBAL REUSABLE array `SEED_ORGANIZATIONS` (backend/src/database/shared/
 * SeedTenancy.ts) — adding an org there is the ONLY change needed for it to
 * receive QAN demo data; no per-org recoding. Read-only access for DEMO is
 * enforced at the IAM layer (Demo role), not by the data.
 *
 * Rows mirror the TFO-Agent QAN exporter shape (qan-ingest.controller.ts,
 * table migration 1704240000011):
 *   agent_type "qan-postgresql-pgstatements" → engine "postgresql"
 *   agent_type "qan-clickhouse-querylog"     → engine "clickhouse"
 *   (mapping: QANClickHouseRepository.AGENT_TYPE_TO_ENGINE)
 *
 * Units: m_query_time_* are SECONDS (read side multiplies by 1000 for ms).
 * query_id is STABLE per fingerprint (read side groups by it).
 *
 * Guarded by TELEMETRYFLOW_USE_MOCK=true or SEED_DEMO_DATA=true (demo only).
 * Idempotent: per-org freshness check — an org whose newest period_start is
 * < FRESHNESS_MINUTES old is skipped, so re-runs never duplicate live rows.
 */

import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseSeed } from "@/database/shared/BaseClickHouseSeed";
import { SEED_ORGANIZATIONS } from "@/database/shared/SeedTenancy";

/** Skip an org when its newest QAN row is younger than this (idempotency). */
const FRESHNESS_MINUTES = 10;
/** Rolling window covered by the generated snapshots. */
const WINDOW_MINUTES = 60;
/** Snapshot interval — the exporter's default scrape period. */
const PERIOD_LENGTH_SECS = 60;

const PG_AGENT_ID = "qan-seed-postgresql";
const CH_AGENT_ID = "qan-seed-clickhouse";
const PG_AGENT_TYPE = "qan-postgresql-pgstatements";
const CH_AGENT_TYPE = "qan-clickhouse-querylog";

function jitter(base: number, pct: number): number {
  const delta = base * pct;
  return base + (Math.random() - 0.5) * 2 * delta;
}

/** Stable non-negative hash → hex, for deterministic query_id per fingerprint. */
function stableId(prefix: string, s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = (h * 33) ^ s.charCodeAt(i);
  }
  return `${prefix}-${(h >>> 0).toString(16)}`;
}

/** DateTime64(3) literal: "YYYY-MM-DD HH:mm:ss.SSS" (no T/Z — CH JSONEachRow). */
function fmtDate(d: Date): string {
  return d.toISOString().replace("T", " ").replace("Z", "");
}

interface PgTpl {
  queryid: number;
  fingerprint: string;
  query_text: string;
  dbname: string;
  usename: string;
  calls: number;
  meanMs: number;
  rows: number;
}

interface ChTpl {
  query_fingerprint: string;
  query_kind: string;
  query_duration_ms: number;
  read_rows: number;
  read_bytes: number;
  result_rows: number;
  memory_usage: number;
  user: string;
  databases: string[];
  tables: string[];
  normalized_query: string;
}

// Same dataset the standalone injector (scripts/inject-qan-data.ts) writes —
// one source of query shapes, reused for every seeded org.
const pgTemplates: PgTpl[] = [
  { queryid: 1001, fingerprint: "SELECT * FROM users WHERE id = $1", query_text: "SELECT * FROM users WHERE id = 12345", dbname: "telemetryflow_db", usename: "app_user", calls: 120, meanMs: 3.0, rows: 120 },
  { queryid: 1002, fingerprint: "SELECT o.*, u.name FROM orders o JOIN users u ON o.user_id = u.id WHERE o.created_at > $1", query_text: "SELECT o.*, u.name FROM orders o JOIN users u ON o.user_id = u.id WHERE o.created_at > '2025-01-01'", dbname: "telemetryflow_db", usename: "app_user", calls: 45, meanMs: 58.1, rows: 450 },
  { queryid: 1003, fingerprint: "UPDATE user_sessions SET last_active = NOW(), data = $1 WHERE session_id = $2", query_text: "UPDATE user_sessions SET last_active = NOW(), data = '{}' WHERE session_id = 'abc'", dbname: "telemetryflow_db", usename: "app_user", calls: 180, meanMs: 2.0, rows: 180 },
  { queryid: 1004, fingerprint: "SELECT count(*) FROM notifications WHERE user_id = $1 AND read = false", query_text: "SELECT count(*) FROM notifications WHERE user_id = 12345 AND read = false", dbname: "telemetryflow_db", usename: "readonly_user", calls: 620, meanMs: 0.3, rows: 620 },
  { queryid: 1005, fingerprint: "DELETE FROM expired_sessions WHERE expires_at < NOW()", query_text: "DELETE FROM expired_sessions WHERE expires_at < NOW()", dbname: "telemetryflow_db", usename: "cleanup_user", calls: 2, meanMs: 9000.0, rows: 80000 },
  { queryid: 1006, fingerprint: "SELECT * FROM audit_logs WHERE action = $1 AND created_at >= $2 ORDER BY created_at DESC LIMIT $3", query_text: "SELECT * FROM audit_logs WHERE action = 'LOGIN' AND created_at >= '2025-06-01' ORDER BY created_at DESC LIMIT 50", dbname: "telemetryflow_db", usename: "audit_user", calls: 35, meanMs: 8.0, rows: 350 },
  { queryid: 1007, fingerprint: "INSERT INTO metrics_snapshot (metric_type, value, labels) VALUES ($1, $2, $3)", query_text: "INSERT INTO metrics_snapshot (metric_type, value, labels) VALUES ('cpu', 45.2, '{}')", dbname: "telemetryflow_db", usename: "metrics_writer", calls: 1500, meanMs: 0.2, rows: 1500 },
  { queryid: 1008, fingerprint: "SELECT n.nspname, c.relname FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid", query_text: "SELECT n.nspname, c.relname FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid", dbname: "telemetryflow_db", usename: "readonly_user", calls: 50, meanMs: 2.0, rows: 500 },
];

const chTemplates: ChTpl[] = [
  { query_fingerprint: "SELECT toStartOfMonth(timestamp) AS month, count() AS cnt FROM events GROUP BY month ORDER BY month", query_kind: "Select", query_duration_ms: 45.3, read_rows: 14000000, read_bytes: 560000000, result_rows: 12, memory_usage: 524288000, user: "default", databases: ["telemetryflow_db"], tables: ["events"], normalized_query: "SELECT toStartOfMonth(timestamp) AS month, count() AS cnt FROM telemetryflow_db.events GROUP BY month ORDER BY month" },
  { query_fingerprint: "INSERT INTO metrics_5m SELECT toStartOfFiveMinutes(time), service_name, avg(value) FROM metrics_raw GROUP BY time, service_name", query_kind: "Insert", query_duration_ms: 1850.0, read_rows: 1200000000, read_bytes: 14400000000, result_rows: 0, memory_usage: 1073741824, user: "default", databases: ["telemetryflow_db"], tables: ["metrics_raw", "metrics_5m"], normalized_query: "INSERT INTO telemetryflow_db.metrics_5m SELECT toStartOfFiveMinutes(time), service_name, avg(value) FROM telemetryflow_db.metrics_raw GROUP BY time, service_name" },
  { query_fingerprint: "SELECT service_name, count() AS req_count, avg(duration_ms) AS avg_dur FROM request_log WHERE timestamp >= now() - INTERVAL 1 HOUR GROUP BY service_name ORDER BY req_count DESC LIMIT 20", query_kind: "Select", query_duration_ms: 125.7, read_rows: 750000, read_bytes: 30000000, result_rows: 15, memory_usage: 104857600, user: "analytics_user", databases: ["telemetryflow_db"], tables: ["request_log"], normalized_query: "SELECT service_name, count() AS req_count, avg(duration_ms) AS avg_dur FROM telemetryflow_db.request_log WHERE timestamp >= now() - INTERVAL 1 HOUR GROUP BY service_name ORDER BY req_count DESC LIMIT 20" },
  { query_fingerprint: "SELECT toString(timestamp), level, message FROM application_logs WHERE level IN ('ERROR', 'FATAL') AND timestamp >= now() - INTERVAL 30 MINUTE ORDER BY timestamp DESC LIMIT 100", query_kind: "Select", query_duration_ms: 22.4, read_rows: 53000, read_bytes: 4240000, result_rows: 42, memory_usage: 52428800, user: "default", databases: ["telemetryflow_db"], tables: ["application_logs"], normalized_query: "SELECT toString(timestamp), level, message FROM telemetryflow_db.application_logs WHERE level IN ('ERROR', 'FATAL') AND timestamp >= now() - INTERVAL 30 MINUTE ORDER BY timestamp DESC LIMIT 100" },
  { query_fingerprint: "SELECT host_name, countIf(status_code >= 500) AS errors, count() AS total FROM access_log WHERE timestamp >= today() GROUP BY host_name HAVING errors > 0 ORDER BY errors DESC", query_kind: "Select", query_duration_ms: 78.9, read_rows: 350000, read_bytes: 14000000, result_rows: 3, memory_usage: 78643200, user: "monitoring_user", databases: ["telemetryflow_db"], tables: ["access_log"], normalized_query: "SELECT host_name, countIf(status_code >= 500) AS errors, count() AS total FROM telemetryflow_db.access_log WHERE timestamp >= today() GROUP BY host_name HAVING errors > 0 ORDER BY errors DESC" },
  { query_fingerprint: "CREATE MATERIALIZED VIEW metrics_5m_mv TO metrics_5m AS SELECT toStartOfFiveMinutes(time) AS time, service_name, avg(value) AS avg_value FROM metrics_raw GROUP BY time, service_name", query_kind: "Create", query_duration_ms: 320.0, read_rows: 0, read_bytes: 0, result_rows: 0, memory_usage: 0, user: "default", databases: ["telemetryflow_db"], tables: [], normalized_query: "CREATE MATERIALIZED VIEW metrics_5m_mv TO telemetryflow_db.metrics_5m AS SELECT toStartOfFiveMinutes(time) AS time, service_name, avg(value) AS avg_value FROM telemetryflow_db.metrics_raw GROUP BY time, service_name" },
];

export class SeedQanMetrics1724800000010 extends BaseClickHouseSeed {
  name = "SeedQanMetrics1724800000010";
  moduleName = "monitoring-database";
  order = 1;

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const demoSeeding =
      process.env.TELEMETRYFLOW_USE_MOCK === "true" ||
      (process.env.SEED_DEMO_DATA || "false").toLowerCase() === "true";
    if (!demoSeeding) {
      this.log(
        "  ⏭️  QAN metrics seed skipped (set TELEMETRYFLOW_USE_MOCK=true or SEED_DEMO_DATA=true).",
      );
      return;
    }

    // GLOBAL REUSABLE ORG ARRAY — every org in SEED_ORGANIZATIONS gets the
    // same QAN dataset (primary + DEMO + any future org), resolved to REAL
    // PostgreSQL UUIDs so JWT-org-scoped queries match.
    const orgIds = await this.resolveOrgIds();
    if (orgIds.size === 0) {
      this.log(
        "  ⚠️  No organizations found in PostgreSQL — run IAM seeds first. Skipping.",
      );
      return;
    }

    for (const [orgCode, organizationId] of orgIds) {
      // NEVER pollute an org that has (or ever had) REAL agent data — the
      // primary org's QAN must show collector data only, never dummy rows.
      if (await this.hasRealAgentData(client, database, organizationId)) {
        this.logSkip(
          `  ⏭️  Org ${orgCode} has real agent QAN data — dummy rows never mixed in`,
        );
        continue;
      }
      if (await this.isOrgFresh(client, database, organizationId)) {
        this.logSkip(`  ⏭️  QAN rows for org ${orgCode} are fresh — skipping`);
        continue;
      }
      const inserted = await this.seedOrg(client, database, organizationId);
      this.logSuccess(
        `  ✅ Seeded QAN demo data for org ${orgCode}: ${inserted} rows (${WINDOW_MINUTES}min window)`,
      );
    }
  }

  /**
   * True when the org has ANY row written by a real TFO-Agent (agent_id not
   * one of the seed agents). Such orgs are never seeded — their QAN page
   * must show only real collector data, never dummy queries.
   */
  private async hasRealAgentData(
    client: ClickHouseClient,
    database: string,
    organizationId: string,
  ): Promise<boolean> {
    const result = await client.query({
      query: `
        SELECT count() AS c
        FROM ${database}.qan_metrics
        WHERE organization_id = {orgId:String}
          AND agent_id NOT IN {seedAgents:Array(String)}
      `,
      query_params: { orgId: organizationId, seedAgents: [PG_AGENT_ID, CH_AGENT_ID] },
      format: "JSONEachRow",
    });
    const rows = (await result.json()) as Array<{ c: string | number }>;
    return Number(rows[0]?.c ?? 0) > 0;
  }

  /** Resolve SEED_ORGANIZATIONS codes → real org UUIDs from PostgreSQL. */
  private async resolveOrgIds(): Promise<Map<string, string>> {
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
      const codes = SEED_ORGANIZATIONS.map((o) => o.code);
      const rows = await pg.query(
        `SELECT code, organization_id::text AS organization_id
           FROM organizations
          WHERE code = ANY($1) AND deleted_at IS NULL`,
        [codes],
      );
      const map = new Map<string, string>();
      for (const r of rows) map.set(r.code, r.organization_id);
      for (const code of codes) {
        if (!map.has(code)) {
          this.log(`  ⚠️  Org '${code}' not found in PostgreSQL — skipped (run IAM seeds).`);
        }
      }
      return map;
    } catch {
      return new Map();
    } finally {
      if (pg.isInitialized) await pg.destroy();
    }
  }

  /** True when the org already has QAN rows newer than FRESHNESS_MINUTES. */
  private async isOrgFresh(
    client: ClickHouseClient,
    database: string,
    organizationId: string,
  ): Promise<boolean> {
    // NOTE: count(), NOT max(period_start) — ClickHouse max() over zero rows
    // returns the type default (epoch "1970-01-01…"), not NULL, which would
    // make an org with ZERO rows look "fresh" and silently skip seeding.
    const result = await client.query({
      query: `
        SELECT count() AS c
        FROM ${database}.qan_metrics
        WHERE organization_id = {orgId:String}
          AND period_start > now64(3) - INTERVAL ${FRESHNESS_MINUTES} MINUTE
      `,
      query_params: { orgId: organizationId },
      format: "JSONEachRow",
    });
    const rows = (await result.json()) as Array<{ c: string | number }>;
    return Number(rows[0]?.c ?? 0) > 0;
  }

  /** Insert the rolling-window snapshot set for one org. Returns row count. */
  private async seedOrg(
    client: ClickHouseClient,
    database: string,
    organizationId: string,
  ): Promise<number> {
    const now = Date.now();
    const snapshots = Math.floor(WINDOW_MINUTES * 60 / PERIOD_LENGTH_SECS);
    const rows: Record<string, unknown>[] = [];

    for (let s = snapshots - 1; s >= 0; s--) {
      const at = new Date(now - s * PERIOD_LENGTH_SECS * 1000);
      rows.push(...this.pgRows(at, organizationId));
      rows.push(...this.chRows(at, organizationId));
    }

    // One insert per org — qan_metrics is small (≤ ~840 rows/org here).
    await this.insertBatch(client, database, "qan_metrics", rows);
    return rows.length;
  }

  private pgRows(at: Date, organizationId: string): Record<string, unknown>[] {
    const rows: Record<string, unknown>[] = [];
    for (const tpl of pgTemplates) {
      const calls = Math.max(1, Math.round(jitter(tpl.calls, 0.4)));
      const meanSec = jitter(tpl.meanMs, 0.4) / 1000; // ms → seconds
      const rowsTotal = calls * Math.round(jitter(tpl.rows / tpl.calls, 0.2));
      const dbSpecific = {
        m_rows_sent_sum: rowsTotal,
        m_rows_examined_sum: rowsTotal,
        m_rows_affected_sum: /^(update|delete|insert)/i.test(tpl.fingerprint) ? rowsTotal : 0,
        m_shared_blks_hit_sum: Math.round(calls * 3),
        m_shared_blks_read_sum: Math.round(calls * 0.05),
        m_shared_blks_dirtied_sum: 0,
        m_temp_blks_read_sum: Math.round(calls * 0.1),
        m_blk_read_time_sum: meanSec * 0.2 * calls,
        m_blk_write_time_sum: 0,
        m_tmp_tables_sum: 0,
        m_tmp_disk_tables_sum: 0,
        m_no_index_used_sum: 0,
      };
      rows.push({
        period_start: fmtDate(at),
        period_length_secs: PERIOD_LENGTH_SECS,
        agent_id: PG_AGENT_ID,
        agent_type: PG_AGENT_TYPE,
        query_id: stableId("pg", tpl.fingerprint),
        fingerprint: tpl.fingerprint,
        example: tpl.query_text,
        example_truncated: 0,
        tables: [],
        database_name: tpl.dbname,
        schema_name: tpl.dbname,
        username: tpl.usename,
        client_host: "localhost",
        num_queries: calls,
        m_query_time_cnt: calls,
        m_query_time_sum: calls * meanSec,
        m_query_time_min: Math.max(0.00001, meanSec * 0.3),
        m_query_time_max: meanSec * jitter(4, 0.3),
        m_query_time_p99: meanSec * jitter(2.5, 0.2),
        num_queries_with_warnings: 0,
        num_queries_with_errors: 0,
        db_specific: JSON.stringify(dbSpecific),
        labels: {},
        organization_id: organizationId,
        workspace_id: "",
        tenant_id: "",
      });
    }
    return rows;
  }

  private chRows(at: Date, organizationId: string): Record<string, unknown>[] {
    const rows: Record<string, unknown>[] = [];
    for (const tpl of chTemplates) {
      const calls = Math.max(1, Math.round(jitter(50, 0.4)));
      const durSec = jitter(tpl.query_duration_ms, 0.4) / 1000; // ms → seconds
      const readRows = Math.round(jitter(tpl.read_rows, 0.3));
      const dbSpecific = {
        m_rows_examined_sum: readRows * calls,
        m_rows_sent_sum: tpl.result_rows * calls,
        m_rows_affected_sum: tpl.query_kind === "Insert" ? readRows * calls : 0,
        m_read_bytes_sum: Math.round(jitter(tpl.read_bytes, 0.3)) * calls,
        m_memory_usage_sum: Math.round(jitter(tpl.memory_usage, 0.2)) * calls,
        m_result_rows_sum: tpl.result_rows * calls,
      };
      rows.push({
        period_start: fmtDate(at),
        period_length_secs: PERIOD_LENGTH_SECS,
        agent_id: CH_AGENT_ID,
        agent_type: CH_AGENT_TYPE,
        query_id: stableId("ch", tpl.query_fingerprint),
        fingerprint: tpl.query_fingerprint,
        example: tpl.normalized_query,
        example_truncated: 0,
        tables: tpl.tables,
        database_name: tpl.databases[0] || "",
        schema_name: "",
        username: tpl.user,
        client_host: "localhost",
        num_queries: calls,
        m_query_time_cnt: calls,
        m_query_time_sum: calls * durSec,
        m_query_time_min: Math.max(0.00001, durSec * 0.3),
        m_query_time_max: durSec * jitter(4, 0.3),
        m_query_time_p99: durSec * jitter(2.5, 0.2),
        num_queries_with_warnings: 0,
        num_queries_with_errors: 0,
        db_specific: JSON.stringify(dbSpecific),
        labels: { query_kind: tpl.query_kind },
        organization_id: organizationId,
        workspace_id: "",
        tenant_id: "",
      });
    }
    return rows;
  }
}
