import { Injectable, Logger, OnModuleInit, Optional } from "@nestjs/common";
import { DataSource } from "typeorm";
import { ClickHouseService, MetricRecord } from "@/shared/clickhouse/clickhouse.service";
import { randomUUID } from "crypto";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface DbRouteConfig {
  prefix: string;
  table: string;
  instanceCol: string;
  instanceType: "UUID" | "String";
  transform: (record: MetricRecord, instanceId: string) => Record<string, unknown>;
}

function extractInstance(record: MetricRecord): string {
  const attrs = record.resource_attributes || {};
  return (
    attrs["db.instance.id"] ||
    attrs["db.instance.identifier"] ||
    attrs["db.cluster.identifier"] ||
    attrs["cluster_identifier"] ||
    attrs["net.host.name"] ||
    attrs["server.address"] ||
    attrs["host.name"] ||
    ""
  );
}

/**
 * Normalize a host so agent-reported and inventory-registered values match
 * despite case/port/format drift (e.g. "LocalHost:8123" vs "localhost").
 * Lowercases, trims, and strips a trailing ":port".
 */
function normalizeHost(host: string | undefined | null): string {
  if (!host) return "";
  return String(host).trim().toLowerCase().replace(/:\d+$/, "");
}

function toIsoString(ts: Date | string): string {
  return typeof ts === "string" ? ts : ts.toISOString();
}

const DB_ROUTES: DbRouteConfig[] = [
  {
    prefix: "db.postgresql.",
    table: "db_postgresql_metrics",
    instanceCol: "instance_id",
    instanceType: "UUID",
    transform: (r, iid) => {
      const attrs = r.resource_attributes || {};
      const dpAttrs = (r.metric_attributes || r.labels || {}) as Record<string, string>;
      return {
        timestamp: toIsoString(r.timestamp),
        instance_id: iid,
        instance_host: attrs["db.instance.host"] || attrs["net.host.name"] || "unknown",
        dbname: dpAttrs["dbname"] || attrs["db.name"] || "telemetryflow_db",
        metric_name: r.metric_name,
        value: r.value,
        labels: dpAttrs,
        organization_id: r.organization_id || "",
        workspace_id: r.workspace_id || "",
        tenant_id: r.tenant_id || "",
      };
    },
  },
  {
    prefix: "db.mysql.",
    table: "db_mysql_metrics",
    instanceCol: "instance_id",
    instanceType: "String",
    transform: (r, iid) => ({
      timestamp: toIsoString(r.timestamp),
      organization_id: r.organization_id || "",
      workspace_id: r.workspace_id || "",
      instance_id: iid,
      metric_name: r.metric_name,
      metric_value: r.value,
      metric_type: r.metric_type || "gauge",
    }),
  },
  {
    prefix: "db.mongodb.",
    table: "db_mongodb_metrics",
    instanceCol: "instance_id",
    instanceType: "String",
    transform: (r, iid) => {
      const attrs = r.resource_attributes || {};
      return {
        timestamp: toIsoString(r.timestamp),
        organization_id: r.organization_id || "",
        workspace_id: r.workspace_id || "",
        instance_id: iid,
        replica_set: attrs["db.mongodb.replica_set"] || "",
        member_state: attrs["db.mongodb.member_state"] || "UNKNOWN",
        metric_name: r.metric_name,
        metric_value: r.value,
        labels: (r.metric_attributes || r.labels || {}) as Record<string, string>,
      };
    },
  },
  {
    prefix: "db.clickhouse.",
    table: "db_clickhouse_metrics",
    instanceCol: "instance_id",
    instanceType: "String",
    transform: (r, iid) => {
      const attrs = r.resource_attributes || {};
      return {
        timestamp: toIsoString(r.timestamp),
        organization_id: r.organization_id || "",
        workspace_id: r.workspace_id || "",
        instance_id: iid,
        cluster_name: attrs["db.clickhouse.cluster_name"] || "",
        shard_num: parseInt(attrs["db.clickhouse.shard_num"] || "0", 10),
        replica_name: attrs["db.clickhouse.replica_name"] || "",
        host: attrs["db.instance.host"] || attrs["net.host.name"] || "",
        metric_name: r.metric_name,
        metric_value: r.value,
        metric_type: r.metric_type || "gauge",
      };
    },
  },
  {
    prefix: "db.cockroachdb.",
    table: "db_cockroachdb_metrics",
    instanceCol: "instance_id",
    instanceType: "String",
    transform: (r, iid) => {
      const attrs = r.resource_attributes || {};
      return {
        timestamp: toIsoString(r.timestamp),
        organization_id: r.organization_id || "",
        workspace_id: r.workspace_id || "",
        instance_id: iid,
        node_id: attrs["db.cockroachdb.node_id"] || "",
        store_id: attrs["db.cockroachdb.store_id"] || "",
        metric_name: r.metric_name,
        metric_value: r.value,
        metric_type: r.metric_type || "gauge",
        labels: (r.metric_attributes || r.labels || {}) as Record<string, string>,
      };
    },
  },
  {
    prefix: "db.timescaledb.",
    table: "db_timescaledb_metrics",
    instanceCol: "instance_id",
    instanceType: "String",
    transform: (r, iid) => {
      const attrs = r.resource_attributes || {};
      return {
        timestamp: toIsoString(r.timestamp),
        organization_id: r.organization_id || "",
        workspace_id: r.workspace_id || "",
        instance_id: iid,
        host: attrs["db.instance.host"] || attrs["net.host.name"] || "",
        metric_name: r.metric_name,
        metric_value: r.value,
        metric_type: r.metric_type || "gauge",
      };
    },
  },
  {
    prefix: "db.mssql.",
    table: "db_mssql_metrics",
    instanceCol: "instance_id",
    instanceType: "UUID",
    transform: (r, iid) => ({
      timestamp: toIsoString(r.timestamp),
      instance_id: iid,
      metric_name: r.metric_name,
      value: r.value,
      labels: (r.metric_attributes || r.labels || {}) as Record<string, string>,
      organization_id: r.organization_id || "",
      workspace_id: r.workspace_id || "",
      tenant_id: r.tenant_id || "",
    }),
  },
  {
    prefix: "db.sqlite3.",
    table: "db_sqlite3_metrics",
    instanceCol: "instance_id",
    instanceType: "String",
    transform: (r, iid) => ({
      timestamp: toIsoString(r.timestamp),
      organization_id: r.organization_id || "",
      workspace_id: r.workspace_id || "",
      instance_id: iid,
      metric_name: r.metric_name,
      metric_value: r.value,
      labels: (r.metric_attributes || r.labels || {}) as Record<string, string>,
    }),
  },
  {
    prefix: "rds.",
    table: "db_rds_mysql_metrics",
    instanceCol: "instance_id",
    instanceType: "String",
    transform: (r, iid) => {
      const attrs = r.resource_attributes || {};
      return {
        organization_id: r.organization_id || "",
        workspace_id: r.workspace_id || "",
        instance_id: iid,
        db_instance_identifier: attrs["db.instance.identifier"] || attrs["db.instance.name"] || iid,
        metric_name: r.metric_name,
        source: attrs["cloud.provider"] || "rds",
        value: r.value,
        unit: r.unit || "",
        dimensions: (r.metric_attributes || r.labels || {}) as Record<string, string>,
        timestamp: toIsoString(r.timestamp),
      };
    },
  },
  {
    prefix: "aurora.",
    table: "db_aurora_metrics",
    instanceCol: "cluster_identifier",
    instanceType: "String",
    transform: (r, clusterId) => {
      const attrs = r.resource_attributes || {};
      return {
        organization_id: r.organization_id || "",
        workspace_id: r.workspace_id || "",
        cluster_identifier: clusterId,
        instance_identifier: attrs["db.instance.identifier"] || attrs["db.instance.name"] || "",
        metric_name: r.metric_name,
        metric_category: attrs["db.metric_category"] || "",
        value: r.value,
        unit: r.unit || "",
        dimensions: (r.metric_attributes || r.labels || {}) as Record<string, string>,
        timestamp: toIsoString(r.timestamp),
      };
    },
  },
  {
    prefix: "db.dynamodb.",
    table: "db_dynamodb_metrics",
    instanceCol: "instance_id",
    instanceType: "UUID",
    transform: (r, iid) => {
      const attrs = r.resource_attributes || {};
      const labels = (r.metric_attributes || r.labels || {}) as Record<string, string>;
      const ts = toIsoString(r.timestamp);
      return {
        timestamp: ts,
        tenant_id: r.tenant_id || "",
        organization_id: r.organization_id || "",
        workspace_id: r.workspace_id || "",
        instance_id: iid,
        region: attrs["cloud.region"] || "",
        table_name: labels.table_name || attrs["db.dynamodb.table_name"] || "",
        index_name: labels.index_name || "",
        metric_name: r.metric_name,
        metric_value: r.value,
        metric_stat: attrs["db.metric_stat"] || "sum",
        dimensions: labels,
        collected_at: ts,
        inserted_at: ts,
      };
    },
  },
];

export interface UniversalMetricBatchSplit {
  generic: MetricRecord[];
  dbMetrics: Map<string, { config: DbRouteConfig; records: MetricRecord[] }>;
  dbPostgres: MetricRecord[];
  rejectedCount: number;
}

/**
 * Inventory lookups are always per organization: host names and agent aliases
 * repeat across tenants.
 */
const scoped = (organizationId: string | undefined, value: string): string =>
  `${organizationId || ""}\u0000${value}`;

@Injectable()
export class DbUniversalMetricRouter implements OnModuleInit {
  private readonly logger = new Logger(DbUniversalMetricRouter.name);
  private readonly sortedRoutes: DbRouteConfig[];
  private knownInstanceIds = new Set<string>();
  private hostTypeToId = new Map<string, string>();
  private hostOnlyToId = new Map<string, string>();
  private aliasCache = new Map<string, string>();
  private refreshTimer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly clickhouse: ClickHouseService,
    @Optional() private readonly dataSource?: DataSource,
  ) {
    this.sortedRoutes = [...DB_ROUTES].sort((a, b) => b.prefix.length - a.prefix.length);
  }

  async onModuleInit() {
    await this.refreshInventoryMap();
    this.refreshTimer = setInterval(() => this.refreshInventoryMap(), 60_000);
  }

  private async refreshInventoryMap() {
    if (!this.dataSource) return;
    try {
      const rows: any[] = await this.dataSource.query(
        `SELECT id, organization_id, host, type, metadata FROM database_instances WHERE deleted_at IS NULL`,
      );
      this.knownInstanceIds = new Set(
        rows.map((r) => scoped(r.organization_id, r.id)),
      );
      // Composite key uses a NORMALIZED host so "localhost:8123" / "LocalHost"
      // still match an inventory row registered as "localhost".
      this.hostTypeToId = new Map(
        rows.map((r) => [
          scoped(r.organization_id, `${normalizeHost(r.host)}:${r.type}`),
          r.id,
        ]),
      );
      // Host-only fallback (type ignored) — covers engines where the inventory
      // `type` column doesn't exactly match the metric-derived type, and the
      // common single-instance-per-host case. Last row wins per host.
      this.hostOnlyToId = new Map<string, string>();
      for (const r of rows) {
        const nh = normalizeHost(r.host);
        if (nh) this.hostOnlyToId.set(scoped(r.organization_id, nh), r.id);
      }
      this.aliasCache.clear();

      for (const r of rows) {
        const meta = typeof r.metadata === "string" ? JSON.parse(r.metadata || "{}") : (r.metadata || {});
        for (const key of ["agent_instance_id", "agent_id", "collector_id"]) {
          const alias = meta[key];
          if (alias) {
            this.aliasCache.set(scoped(r.organization_id, String(alias)), r.id);
          }
        }
      }

      this.logger.debug(`Loaded ${rows.length} inventory instances (${this.aliasCache.size} aliases) for ID resolution`);
    } catch (err: any) {
      this.logger.warn(`Failed to load inventory map: ${err.message}`);
    }
  }

  splitBatch(records: MetricRecord[]): UniversalMetricBatchSplit {
    const generic: MetricRecord[] = [];
    const dbMetrics = new Map<string, { config: DbRouteConfig; records: MetricRecord[] }>();
    const dbPostgres: MetricRecord[] = [];
    let rejectedCount = 0;

    for (const record of records) {
      const name = record.metric_name;

      const route = this.sortedRoutes.find((r) => name.startsWith(r.prefix));
      if (!route) {
        generic.push(record);
        continue;
      }

      if (!record.organization_id) {
        rejectedCount++;
        continue;
      }

      if (!dbMetrics.has(route.table)) {
        dbMetrics.set(route.table, { config: route, records: [] });
      }
      dbMetrics.get(route.table)!.records.push(record);
    }

    if (rejectedCount > 0) {
      this.logger.warn(`Rejected ${rejectedCount} DB metrics: missing organization_id`);
    }

    return { generic, dbMetrics, dbPostgres, rejectedCount };
  }

  async routeToDbMonitoring(
    dbMetrics: Map<string, { config: DbRouteConfig; records: MetricRecord[] }>,
  ): Promise<number> {
    if (dbMetrics.size === 0) return 0;

    let totalInserted = 0;
    const database = this.clickhouse.getDatabase();
    const touchedInstances = new Set<string>();

    for (const [table, { config, records }] of dbMetrics.entries()) {
      try {
        const rows = records.map((r) => {
          const rawId = extractInstance(r);
          const instanceId = this.resolveInstanceId(rawId, config.instanceType, r);
          if (
            this.knownInstanceIds.has(scoped(r.organization_id, instanceId))
          ) {
            touchedInstances.add(instanceId);
          }
          return config.transform(r, instanceId);
        });

        await this.clickhouse.getClient().insert({
          table: `${database}.${table}`,
          values: rows,
          format: "JSONEachRow",
        });

        totalInserted += rows.length;
      } catch (error) {
        this.logger.error(
          `Failed to insert ${records.length} rows into ${table}: ${error.message}`,
          error.stack,
        );
      }
    }

    if (touchedInstances.size > 0 && this.dataSource) {
      const ids = [...touchedInstances].map((_, i) => `$${i + 1}`).join(",");
      try {
        await this.dataSource.query(
          `UPDATE database_instances SET updated_at = NOW(), status = 'online' WHERE id IN (${ids}) AND deleted_at IS NULL`,
          [...touchedInstances],
        );
      } catch {
        // Best-effort — don't fail ingestion for a status touch
      }
    }

    this.logger.log(`Routed ${totalInserted} DB metrics via universal router`);
    return totalInserted;
  }

  private resolveInstanceId(
    rawId: string,
    instanceType: "UUID" | "String",
    record: MetricRecord,
  ): string {
    const org = record.organization_id;
    if (rawId && this.knownInstanceIds.has(scoped(org, rawId))) {
      return rawId;
    }

    if (rawId) {
      const cached = this.aliasCache.get(scoped(org, rawId));
      if (cached) return cached;
    }

    const attrs = record.resource_attributes || {};
    const host = attrs["db.instance.host"] || attrs["net.host.name"] || attrs["server.address"] || "";
    const dbSystem = attrs["db.system"] || "";

    const typeFromMetric = record.metric_name?.split(".").slice(0, 2).join(".");
    const dbType = dbSystem || this.guessDbType(typeFromMetric || "");
    const nh = normalizeHost(host);

    // 1) Composite normalized host:type match.
    const hostKey = `${nh}:${dbType}`;
    const inventoryId = nh
      ? this.hostTypeToId.get(scoped(org, hostKey))
      : undefined;
    if (inventoryId) {
      if (rawId) this.aliasCache.set(scoped(org, rawId), inventoryId);
      return inventoryId;
    }

    // 2) Host-only fallback (normalized) — resolves the common case where the
    //    agent-reported host matches the inventory host but the `type` differs
    //    (e.g. "clickhouse" vs "ClickHouse") or the port drifted.
    if (nh) {
      const byHost = this.hostOnlyToId.get(scoped(org, nh));
      if (byHost) {
        if (rawId) {
          this.aliasCache.set(scoped(org, rawId), byHost);
          this.aliasCache.set(scoped(org, nh), byHost);
        }
        return byHost;
      }
      // The agent may carry the host in db.instance.id directly instead of
      // net.host.name — try it as a normalized host too.
      const rawNorm = normalizeHost(rawId);
      if (rawNorm && rawNorm !== nh) {
        const byRaw = this.hostOnlyToId.get(scoped(org, rawNorm));
        if (byRaw) {
          this.aliasCache.set(scoped(org, rawId), byRaw);
          return byRaw;
        }
      }
    }

    if (instanceType === "String") {
      return rawId || `auto-${randomUUID().substring(0, 8)}`;
    }

    if (rawId && UUID_RE.test(rawId)) {
      return rawId;
    }

    const port = attrs["db.instance.port"] || attrs["net.host.port"] || "";
    const seed = `${record.organization_id || ""}:${host}:${port}`;
    const hash = require("crypto").createHash("sha256").update(seed).digest("hex");
    return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
  }

  private guessDbType(prefix: string): string {
    const map: Record<string, string> = {
      "db.postgresql": "postgresql",
      "db.mysql": "mysql",
      "db.clickhouse": "clickhouse",
      "db.mongodb": "mongodb",
      "db.mssql": "mssql",
      "db.cockroachdb": "cockroachdb",
      "db.timescaledb": "timescaledb",
      "db.sqlite3": "sqlite3",
    };
    for (const [k, v] of Object.entries(map)) {
      if (prefix.startsWith(k)) return v;
    }
    return "";
  }
}
