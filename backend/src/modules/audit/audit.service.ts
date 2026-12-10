import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import { Injectable, Optional } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { randomUUID } from "crypto";
import { LoggerService } from "../../logger/logger.service";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { resolveRollupTable } from "@/shared/clickhouse/resolve-rollup-table";
import { TELEMETRYFLOW_HARD_LIMIT } from "@/shared/constants/telemetry-limits";

export enum AuditEventType {
  AUTH = "AUTH",
  AUTHZ = "AUTHZ",
  DATA = "DATA",
  SYSTEM = "SYSTEM",
}

export enum AuditEventResult {
  SUCCESS = "SUCCESS",
  FAILURE = "FAILURE",
  DENIED = "DENIED",
}

export interface AuditQueryFilterOptions {
  userId?: string;
  userEmail?: string;
  eventType?: string;
  result?: string;
  action?: string;
  resource?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  /** Tenant isolation: restrict results to this organization (+ org-less system
   *  rows). Derived from the caller's JWT, never from client input. */
  organizationId?: string;
  /** Also return rows with no organization. Platform roles only. */
  includeSystemRows?: boolean;
}

export interface CreateAuditLogOptions {
  userId?: string;
  userEmail?: string;
  userFirstName?: string;
  userLastName?: string;
  eventType: AuditEventType;
  action: string;
  resource?: string;
  result: AuditEventResult;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, any>;
  errorMessage?: string;
  tenantId?: string;
  organizationId?: string;
}

/** Shape of a stored audit log row (matches ClickHouse schema). */
interface AuditLogRow {
  id: string;
  timestamp: string;
  user_id: string;
  user_email: string;
  user_first_name: string;
  user_last_name: string;
  event_type: string;
  action: string;
  resource: string;
  resource_id: string;
  result: string;
  error_message: string;
  error_code: string;
  ip_address: string;
  user_agent: string;
  request_method: string;
  request_path: string;
  metadata: string;
  tenant_id: string;
  workspace_id: string;
  organization_id: string;
  region_id: string;
  session_id: string;
  correlation_id: string;
  duration_ms: number;
}

/** Maximum events kept in-memory when ClickHouse is unavailable. */
const MEMORY_BUFFER_MAX = 5000;

/** Metadata keys whose values are redacted before an audit row is persisted,
 *  so a caller that accidentally passes a credential in `metadata` never writes
 *  it in plaintext to the audit trail. Matched case-insensitively. */
const SENSITIVE_METADATA_KEYS = new Set<string>([
  "password",
  "passwd",
  "pwd",
  "token",
  "accesstoken",
  "access_token",
  "refreshtoken",
  "refresh_token",
  "secret",
  "clientsecret",
  "client_secret",
  "authorization",
  "apikey",
  "api_key",
  "cookie",
  "credential",
  "credentials",
]);

/** TTL for the pagination-count cache. The audit page re-requests the total on
 *  every filter/page change; an exact COUNT(*) full-scan under heavy ingestion
 *  can take tens of seconds, so we cache it briefly (the total only drifts by
 *  the trickle of new control-plane events). */
const COUNT_CACHE_TTL_MS = 30_000;

@Injectable()
export class AuditService {
  private readonly context = AuditService.name;

  /** In-memory ring buffer — used when ClickHouse is unavailable. */
  private memoryBuffer: AuditLogRow[] = [];

  /** Short-TTL cache of filtered counts, keyed by the filter signature. */
  private readonly countCache = new Map<string, { count: number; at: number }>();
  private clickhouseAvailable = true;

  constructor(
    private readonly logger: LoggerService,
    private readonly clickhouseService: ClickHouseService,
    @Optional()
    @InjectDataSource()
    private readonly dataSource?: DataSource,
  ) {}

  /** Qualify a table name with the configured database prefix */
  private q(table: string): string {
    return this.clickhouseService.qualifyTable(table);
  }

  // ─── WRITE ──────────────────────────────────────────────────────────

  async log(options: CreateAuditLogOptions): Promise<void> {
    const logLevel =
      options.result === AuditEventResult.SUCCESS ? "log" : "warn";
    const resource = options.resource ? ` ${options.resource}` : "";
    const message = `[${options.eventType}] ${options.action}${resource} - ${options.result}`;

    if (logLevel === "log") {
      this.logger.log(`✓ ${message}`, this.context);
    } else {
      this.logger.warn(`⚠ ${message}`, this.context);
    }

    const meta = options.metadata || {};
    const row = this.buildRow(options, meta);

    try {
      await this.clickhouseService.getClient().insert({
        table: "audit_logs",
        values: [row],
        format: "JSONEachRow",
        // Audit writes are fire-and-forget: hand the row to ClickHouse's
        // async-insert buffer and return immediately instead of blocking the
        // request connection for the flush + 7-MV cascade (p90 ~3s otherwise).
        // ClickHouse batches server-side (async_insert_busy_timeout_ms).
        clickhouse_settings: {
          async_insert: 1,
          wait_for_async_insert: 0,
        },
      });
      this.clickhouseAvailable = true;

      // Dual-write: forward audit event to unified logs table (fire-and-forget, non-fatal)
      this.clickhouseService
        .insertAuditLogsToMainLogs({
          timestamp: row.timestamp,
          event_type: row.event_type,
          action: row.action,
          resource: row.resource,
          resource_id: row.resource_id,
          result: row.result,
          user_id: row.user_id,
          user_email: row.user_email,
          ip_address: row.ip_address,
          organization_id: row.organization_id,
          workspace_id: row.workspace_id,
          tenant_id: row.tenant_id,
          duration_ms: row.duration_ms,
          error_message: row.error_message,
        })
        .catch(() => {
          // Non-fatal — primary audit_logs write already succeeded
        });
    } catch {
      // ClickHouse unavailable — store in memory so the audit page still works
      if (this.clickhouseAvailable) {
        this.logger.warn(
          "ClickHouse unavailable — audit events stored in memory buffer",
          this.context,
        );
        this.clickhouseAvailable = false;
      }
      this.pushToBuffer(row);
    }
  }

  async logAuth(
    action: string,
    result: AuditEventResult,
    options: Partial<CreateAuditLogOptions> = {},
  ): Promise<void> {
    return this.log({
      eventType: AuditEventType.AUTH,
      action,
      result,
      ...options,
    });
  }

  async logAuthz(
    action: string,
    result: AuditEventResult,
    options: Partial<CreateAuditLogOptions> = {},
  ): Promise<void> {
    return this.log({
      eventType: AuditEventType.AUTHZ,
      action,
      result,
      ...options,
    });
  }

  async logData(
    action: string,
    result: AuditEventResult,
    options: Partial<CreateAuditLogOptions> = {},
  ): Promise<void> {
    return this.log({
      eventType: AuditEventType.DATA,
      action,
      result,
      ...options,
    });
  }

  async logSystem(
    action: string,
    result: AuditEventResult,
    options: Partial<CreateAuditLogOptions> = {},
  ): Promise<void> {
    return this.log({
      eventType: AuditEventType.SYSTEM,
      action,
      result,
      ...options,
    });
  }

  // ─── READ ───────────────────────────────────────────────────────────

  async query(
    options: AuditQueryFilterOptions & { limit?: number; offset?: number },
  ): Promise<any[]> {
    try {
      const { limit = 50, offset = 0 } = options;
      const { where, queryParams } = this.buildFilterClause(options);
      queryParams.qLimit = limit;
      queryParams.qOffset = offset;

      const auditTable = this.q("audit_logs");
      const query = `
        SELECT
          id, timestamp, user_id, user_email, user_first_name, user_last_name,
          event_type, action, resource, resource_id, result,
          error_message, error_code, ip_address, user_agent,
          request_method, request_path, metadata,
          tenant_id, workspace_id, organization_id, region_id,
          session_id, correlation_id, duration_ms
        FROM ${auditTable}
        WHERE ${where}
        ORDER BY timestamp DESC
        LIMIT {qLimit:UInt32} OFFSET {qOffset:UInt32}`;

      const result = await this.clickhouseService
        .getClient()
        .query({ query, query_params: queryParams, format: "JSONEachRow" });
      const rows = await result.json() as any[];
      return this.enrichWithOrganizationInfo(rows);
    } catch {
      // Fallback to in-memory buffer
      return this.queryMemory(options);
    }
  }

  async countFiltered(
    options: AuditQueryFilterOptions = {},
  ): Promise<{ count: number }> {
    const hasFilters = Object.values(options).some(
      (v) => v !== undefined && v !== "",
    );

    if (!hasFilters) {
      return this.count();
    }

    // Serve a recent cached count when available — avoids re-running an
    // expensive full-scan COUNT on every page/filter change.
    const cacheKey = JSON.stringify(options);
    const cached = this.countCache.get(cacheKey);
    if (cached && Date.now() - cached.at < COUNT_CACHE_TTL_MS) {
      return { count: cached.count };
    }

    try {
      const { where, queryParams } = this.buildFilterClause(options);
      const query = `SELECT COUNT(*) as count FROM ${this.q("audit_logs")} WHERE ${where}`;

      const result = await this.clickhouseService
        .getClient()
        .query({ query, query_params: queryParams, format: "JSONEachRow" });
      const rows: any = await result.json();
      const count = Number(rows[0]?.count) || 0;
      this.countCache.set(cacheKey, { count, at: Date.now() });
      // Bound the cache so a wide variety of ad-hoc filters can't grow it.
      if (this.countCache.size > 200) {
        this.countCache.delete(this.countCache.keys().next().value as string);
      }
      return { count };
    } catch {
      // Fallback to in-memory
      return { count: this.filterMemory(options).length };
    }
  }

  async getById(
    id: string,
    organizationId?: string,
    includeSystemRows = false,
  ): Promise<any> {
    // Tenant isolation — scope by organization_id the same way `buildFilterClause`
    // does for `listLogs` (own org plus org-less system/ingestion rows). An entry
    // belonging to another org returns null → the controller maps it to a 404.
    const orgFilter = organizationId
      ? includeSystemRows
        ? "AND (organization_id = {orgId:String} OR organization_id = '')"
        : "AND organization_id = {orgId:String}"
      : "";
    try {
      const query = `
        SELECT
          id, timestamp, user_id, user_email, user_first_name, user_last_name,
          event_type, action, resource, resource_id, result,
          error_message, error_code, ip_address, user_agent,
          request_method, request_path, metadata,
          tenant_id, workspace_id, organization_id, region_id,
          session_id, correlation_id, duration_ms
        FROM ${this.q("audit_logs")}
        WHERE id = {id:String} ${orgFilter}
        LIMIT 1`;
      const queryParams: Record<string, string> = { id };
      if (organizationId) queryParams.orgId = organizationId;
      const result = await this.clickhouseService.getClient().query({
        query,
        query_params: queryParams,
        format: "JSONEachRow",
      });
      const rows = await result.json() as any[];
      if (!rows[0]) return null;
      const enriched = await this.enrichWithOrganizationInfo([rows[0]]);
      return enriched[0];
    } catch {
      return (
        this.memoryBuffer.find(
          (r) =>
            r.id === id &&
            (!organizationId ||
              r.organization_id === organizationId ||
              (includeSystemRows && r.organization_id === "")),
        ) || null
      );
    }
  }

  // ─── GRAPH DATA ─────────────────────────────────────────────────────

  /**
   * Returns chart series for IAM overview graphs, scoped by organization.
   * Types: "registrations" | "active_users" | "login_activity" | "registrations_by_region"
   */
  async getGraphData(
    type: string,
    from: number,
    to: number,
    organizationId?: string,
    filters?: {
      eventType?: string;
      result?: string;
      userEmail?: string;
      includeSystemRows?: boolean;
    },
  ): Promise<{ series: { name: string; data: [number, number][] }[] }> {
    const table = this.q("audit_logs");
    // Include entries with empty org_id (events logged without org context, e.g. auth interceptor)
    const orgFilter = organizationId
      ? filters?.includeSystemRows
        ? "AND (organization_id = {orgId:String} OR organization_id = '')"
        : "AND organization_id = {orgId:String}"
      : "";
    // Use unix milliseconds for reliable DateTime64 comparison
    const qp: Record<string, any> = {
      fromMs: from,
      toMs: to,
    };
    if (organizationId) qp.orgId = organizationId;

    // Optional dashboard filters (eventType / result / userEmail) applied to
    // ALL audit graph queries so the charts react to the filter section.
    let extraFilter = "";
    if (filters?.eventType) {
      extraFilter += " AND event_type = {fEventType:String}";
      qp.fEventType = filters.eventType;
    }
    if (filters?.result) {
      extraFilter += " AND result = {fResult:String}";
      qp.fResult = filters.result;
    }
    if (filters?.userEmail) {
      extraFilter += " AND user_email ILIKE {fUserEmail:String}";
      qp.fUserEmail = `%${filters.userEmail}%`;
    }

    // Helper: convert ms epoch column to timestamp comparison
    const tsFilter = `AND toUnixTimestamp64Milli(timestamp) >= {fromMs:Int64} AND toUnixTimestamp64Milli(timestamp) <= {toMs:Int64}${extraFilter}`;

    try {
      switch (type) {
        case "registrations": {
          // Adaptive bucket so short time-ranges (15m pill) still produce a
          // multi-point series aligned to the x-axis timeline.
          const regBucket = this.graphBucketMs(from, to);
          const regBucketPg = Math.max(1, Math.round(regBucket / 60_000)); // minutes for PG date_trunc
          // Query PostgreSQL users table by createdAt — covers all users including seeded ones
          if (this.dataSource) {
            const params: any[] = [new Date(from), new Date(to)];
            const orgWhere = organizationId
              ? `AND organization_id = $3`
              : "";
            if (organizationId) params.push(organizationId);
            const pgRows = await this.dataSource.query<
              { t: string; v: string }[]
            >(
              `SELECT date_trunc('hour', "createdAt") + (INTERVAL '1 minute' * ((EXTRACT(MINUTE FROM "createdAt")::int / ${regBucketPg}) * ${regBucketPg} - EXTRACT(MINUTE FROM "createdAt")::int)) AS t,
                      count(*)::int AS v
               FROM users
               WHERE "deletedAt" IS NULL
                 AND "createdAt" >= $1 AND "createdAt" <= $2
                 ${orgWhere}
               GROUP BY t ORDER BY t`,
              params,
            );
            const sparse = pgRows.map(
              (r) => [new Date(r.t).getTime(), Number(r.v)] as [number, number],
            );
            return { series: [{ name: "Registrations", data: this.fillBuckets(sparse, from, to, regBucket) }] };
          }
          // ClickHouse fallback (for environments without PG)
          const q = `
            SELECT toStartOfInterval(timestamp, INTERVAL ${regBucket / 1000} SECOND) AS t, count() AS v
            FROM ${table}
            WHERE event_type = 'AUTH'
              AND action IN ('register', 'create')
              AND result = 'SUCCESS'
              ${tsFilter}
              ${orgFilter}
            GROUP BY t ORDER BY t`;
          const rows = await this.rawQuery<{ t: string; v: string }>(q, qp);
          const sparseCh = rows.map(
            (r) => [new Date(r.t).getTime(), Number(r.v)] as [number, number],
          );
          return { series: [{ name: "Registrations", data: this.fillBuckets(sparseCh, from, to, regBucket) }] };
        }

        case "active_users": {
          // Adaptive bucket (was fixed toStartOfDay — a 15m range produced ZERO
          // day-buckets → completely blank chart)
          const auBucket = this.graphBucketMs(from, to);
          const q = `
            SELECT toStartOfInterval(timestamp, INTERVAL ${auBucket / 1000} SECOND) AS t, uniq(user_id) AS v
            FROM ${table}
            WHERE event_type = 'AUTH' AND result = 'SUCCESS' AND user_id != ''
              ${tsFilter}
              ${orgFilter}
            GROUP BY t ORDER BY t`;
          const rows = await this.rawQuery<{ t: string; v: string }>(q, qp);
          const sparse = rows.map(
            (r) => [new Date(r.t).getTime(), Number(r.v)] as [number, number],
          );
          return {
            series: [{ name: "Active Users", data: this.fillBuckets(sparse, from, to, auBucket) }],
          };
        }

        case "login_activity": {
          // Adaptive bucket (was fixed toStartOfHour — same single-point issue)
          const laBucket = this.graphBucketMs(from, to);
          const laSec = laBucket / 1000;
          // Split all AUTH events by result — covers login, logout, refresh, MFA, etc.
          const qSuccess = `
            SELECT toStartOfInterval(timestamp, INTERVAL ${laSec} SECOND) AS t, count() AS v
            FROM ${table}
            WHERE event_type = 'AUTH' AND result = 'SUCCESS'
              ${tsFilter}
              ${orgFilter}
            GROUP BY t ORDER BY t`;
          const qFailed = `
            SELECT toStartOfInterval(timestamp, INTERVAL ${laSec} SECOND) AS t, count() AS v
            FROM ${table}
            WHERE event_type = 'AUTH' AND result IN ('FAILURE', 'DENIED')
              ${tsFilter}
              ${orgFilter}
            GROUP BY t ORDER BY t`;
          const [rowsOk, rowsFail] = await Promise.all([
            this.rawQuery<{ t: string; v: string }>(qSuccess, qp),
            this.rawQuery<{ t: string; v: string }>(qFailed, qp),
          ]);
          const sparseOk = rowsOk.map(
            (r) => [new Date(r.t).getTime(), Number(r.v)] as [number, number],
          );
          const sparseFail = rowsFail.map(
            (r) => [new Date(r.t).getTime(), Number(r.v)] as [number, number],
          );
          return {
            series: [
              { name: "Successful Logins", data: this.fillBuckets(sparseOk, from, to, laBucket) },
              { name: "Failed Logins", data: this.fillBuckets(sparseFail, from, to, laBucket) },
            ],
          };
        }

        case "registrations_by_region": {
          // Query PostgreSQL users grouped by organization name (no region_id on users entity)
          if (this.dataSource) {
            const params: any[] = [new Date(from), new Date(to)];
            const orgWhere = organizationId
              ? `AND u.organization_id = $3`
              : "";
            if (organizationId) params.push(organizationId);
            const pgRows = await this.dataSource.query<
              { region: string; v: string }[]
            >(
              `SELECT COALESCE(r.name, o.name, u.organization_id::text, 'Unknown') AS region,
                      count(*)::int AS v
               FROM users u
               LEFT JOIN organizations o ON o.organization_id = u.organization_id
               LEFT JOIN regions r ON r.id = o.region_id
               WHERE u."deletedAt" IS NULL
                 AND u."createdAt" >= $1 AND u."createdAt" <= $2
                 ${orgWhere}
               GROUP BY region ORDER BY v DESC LIMIT 10`,
              params,
            );
            const now = Date.now();
            return {
              series: pgRows.map((r) => ({
                name: r.region,
                data: [[now, Number(r.v)]] as [number, number][],
              })),
            };
          }
          // ClickHouse fallback — uses region_id from audit_logs
          const q = `
            SELECT region_id AS region, count() AS v
            FROM ${table}
            WHERE event_type = 'AUTH'
              AND action IN ('register', 'create')
              AND result = 'SUCCESS'
              AND region_id != ''
              ${tsFilter}
              ${orgFilter}
            GROUP BY region ORDER BY v DESC LIMIT 10`;
          const rows = await this.rawQuery<{ region: string; v: string }>(
            q,
            qp,
          );
          const now = Date.now();
          return {
            series: rows.map((r) => ({
              name: r.region,
              data: [[now, Number(r.v)]] as [number, number][],
            })),
          };
        }

        case "audit_events_by_type": {
          // Time-bucketed per event_type so line charts render (single-point
          // series are invisible with showSymbol:false). Bucket interval adapts
          // to the range: 1m for short ranges, up to 1h for day+ ranges.
          const bucket = this.graphBucketMs(from, to);
          const q = `
            SELECT toStartOfInterval(timestamp, INTERVAL ${bucket} SECOND) AS t, event_type AS name, count() AS v
            FROM ${table}
            WHERE 1=1 ${tsFilter} ${orgFilter}
            GROUP BY t, event_type ORDER BY t`;
          const rows = await this.rawQuery<{ t: string; name: string; v: string }>(q, qp);
          const byName = new Map<string, [number, number][]>();
          for (const r of rows) {
            const arr = byName.get(r.name) ?? [];
            arr.push([new Date(r.t).getTime(), Number(r.v)]);
            byName.set(r.name, arr);
          }
          return {
            series: [...byName.entries()].map(([name, data]) => ({ name, data })),
          };
        }

        case "audit_result_distribution": {
          // Time-bucketed per result (same fix as audit_events_by_type)
          const bucket2 = this.graphBucketMs(from, to);
          const q2 = `
            SELECT toStartOfInterval(timestamp, INTERVAL ${bucket2} SECOND) AS t, result AS name, count() AS v
            FROM ${table}
            WHERE 1=1 ${tsFilter} ${orgFilter}
            GROUP BY t, result ORDER BY t`;
          const rows2 = await this.rawQuery<{ t: string; name: string; v: string }>(q2, qp);
          const byResult = new Map<string, [number, number][]>();
          for (const r of rows2) {
            const arr = byResult.get(r.name) ?? [];
            arr.push([new Date(r.t).getTime(), Number(r.v)]);
            byResult.set(r.name, arr);
          }
          return {
            series: [...byResult.entries()].map(([name, data]) => ({ name, data })),
          };
        }

        case "audit_duration_trend": {
          // Adaptive bucketing (was toStartOfHour — single point for <1h ranges)
          const bucket3 = this.graphBucketMs(from, to);
          const q3 = `
            SELECT toStartOfInterval(timestamp, INTERVAL ${bucket3} SECOND) AS t, avg(duration_ms) AS v
            FROM ${table}
            WHERE duration_ms > 0 ${tsFilter} ${orgFilter}
            GROUP BY t ORDER BY t`;
          const rows3 = await this.rawQuery<{ t: string; v: string }>(q3, qp);
          return {
            series: [
              {
                name: "Avg Duration (ms)",
                data: rows3.map(
                  (r) =>
                    [new Date(r.t).getTime(), Math.round(Number(r.v))] as [number, number],
                ),
              },
            ],
          };
        }

        case "total_events": {
          const bucket4 = this.graphBucketMs(from, to);
          const q4 = `
            SELECT toStartOfInterval(timestamp, INTERVAL ${bucket4} SECOND) AS t, count() AS v
            FROM ${table}
            WHERE 1=1 ${tsFilter} ${orgFilter}
            GROUP BY t ORDER BY t`;
          const rows4 = await this.rawQuery<{ t: string; v: string }>(q4, qp);
          const sparse4 = rows4.map(
            (r) => [new Date(r.t).getTime(), Number(r.v)] as [number, number],
          );
          return {
            series: [{ name: "Events", data: this.fillBuckets(sparse4, from, to, bucket4) }],
          };
        }

        default:
          return { series: [] };
      }
    } catch (err) {
      this.logger.warn(
        `[AuditService] getGraphData failed for type=${type}: ${err instanceof Error ? err.message : err}`,
        this.context,
      );
      return { series: [] };
    }
  }

  /**
   * Adaptive bucket interval (ms) for audit graph time-series: targets ~30-60
   * buckets across the requested range so line charts always render a visible
   * shape regardless of the time-range pill selection.
   */
  private graphBucketMs(from: number, to: number): number {
    const rangeMs = Math.max(60_000, to - from);
    const target = Math.max(20, Math.min(60, Math.floor(rangeMs / 60_000)));
    const raw = Math.floor(rangeMs / target);
    // Snap to a clean interval: 1m, 2m, 5m, 10m, 15m, 30m, 1h, 6h, 1d
    const steps = [60_000, 120_000, 300_000, 600_000, 900_000, 1_800_000, 3_600_000, 21_600_000, 86_400_000];
    for (const s of steps) {
      if (raw <= s) return s;
    }
    return 86_400_000;
  }

  /**
   * Fill every bucket boundary in [from, to] with 0 for time buckets missing from sparse results.
   * Used for count/event-based time series so charts show 0 instead of gaps.
   * NOT used for gauge metrics (avg CPU/memory) where 0 would be misleading.
   */
  private fillBuckets(
    sparse: [number, number][],
    from: number,
    to: number,
    stepMs: number,
  ): [number, number][] {
    const dataMap = new Map(sparse);
    const result: [number, number][] = [];
    const start = Math.floor(from / stepMs) * stepMs;
    for (let t = start; t <= to; t += stepMs) {
      result.push([t, dataMap.get(t) ?? 0]);
    }
    return result;
  }

  private async rawQuery<T>(
    query: string,
    queryParams: Record<string, any>,
  ): Promise<T[]> {
    const result = await this.clickhouseService
      .getClient()
      .query({ query, query_params: queryParams, format: "JSONEachRow" });
    return result.json<T>();
  }

  async count(): Promise<{ count: number }> {
    try {
      const rollup = resolveRollupTable("audit_logs", 21600);

      const query = rollup.isMaterializedView
        ? `SELECT sum(count) as count FROM ${this.q(rollup.table)}`
        : `SELECT COUNT(*) as count FROM ${this.q("audit_logs")}`;

      const result = await this.clickhouseService
        .getClient()
        .query({ query, format: "JSONEachRow" });
      const rows: any = await result.json();
      return { count: rows[0]?.count || 0 };
    } catch {
      return { count: this.memoryBuffer.length };
    }
  }

  async getStatistics(options?: AuditQueryFilterOptions): Promise<any> {
    const opts: AuditQueryFilterOptions = options ?? {};
    try {
      const hasFilters = Object.values(opts).some(
        (v) => v !== undefined && v !== "",
      );

      if (hasFilters) {
        // With active filters — query raw table for precise results
        const { where, queryParams } = this.buildFilterClause(opts);
        const query = `
          SELECT
            event_type,
            result,
            COUNT(*) as count
          FROM ${this.q("audit_logs")}
          WHERE ${where}
          GROUP BY event_type, result
        `;
        const result = await this.clickhouseService
          .getClient()
          .query({ query, query_params: queryParams, format: "JSONEachRow" });
        return await result.json();
      }

      // No filters — try rollup MV for efficiency, fall back to raw table if empty
      const rollup = resolveRollupTable("audit_logs", 21600);
      if (rollup.isMaterializedView) {
        const mvResult = await this.clickhouseService
          .getClient()
          .query({
            query: `
              SELECT event_type, result, sum(count) as count
              FROM ${this.q(rollup.table)}
              GROUP BY event_type, result
            `,
            format: "JSONEachRow",
          });
        const mvRows: any[] = await mvResult.json();
        if (mvRows.length > 0) return mvRows;
        // MV is empty (e.g. data pre-dates view creation), fall through to raw table
      }

      // Raw table fallback — always correct, slightly heavier
      const rawResult = await this.clickhouseService
        .getClient()
        .query({
          query: `
            SELECT event_type, result, COUNT(*) as count
            FROM ${this.q("audit_logs")}
            GROUP BY event_type, result
          `,
          format: "JSONEachRow",
        });
      return await rawResult.json();
    } catch {
      // Scope the in-memory fallback to the caller's org so a ClickHouse outage
      // can't surface cross-tenant statistics.
      return this.statisticsFromMemory(opts);
    }
  }

  async export(
    _format: string,
    organizationId?: string,
    includeSystemRows = false,
  ): Promise<any[]> {
    // Org-scope the export so the same tenant isolation `query`/`buildFilterClause`
    // applies to `listLogs` also applies here.
    return this.query({
      limit: TELEMETRYFLOW_HARD_LIMIT,
      offset: 0,
      organizationId,
      includeSystemRows,
    });
  }

  // ─── PRIVATE: ROW BUILDER ──────────────────────────────────────────

  private buildRow(
    options: CreateAuditLogOptions,
    meta: Record<string, any>,
  ): AuditLogRow {
    const now = new Date();
    const p = (n: number, len = 2) => String(n).padStart(len, "0");
    const ts =
      `${now.getUTCFullYear()}-${p(now.getUTCMonth() + 1)}-${p(now.getUTCDate())} ` +
      `${p(now.getUTCHours())}:${p(now.getUTCMinutes())}:${p(now.getUTCSeconds())}.` +
      `${p(now.getUTCMilliseconds(), 3)}000000`;

    return {
      id: randomUUID(),
      timestamp: ts,
      user_id: options.userId || "",
      user_email: options.userEmail || "",
      user_first_name: options.userFirstName || "",
      user_last_name: options.userLastName || "",
      event_type: options.eventType,
      action: options.action,
      resource: options.resource || "",
      resource_id: meta.resourceId || "",
      result: options.result,
      error_message: options.errorMessage || "",
      error_code: meta.statusCode ? String(meta.statusCode) : "",
      ip_address: options.ipAddress || "",
      user_agent: options.userAgent || "",
      request_method: meta.requestMethod || "",
      request_path: meta.requestPath || "",
      metadata: JSON.stringify(this.redactSensitiveMetadata(meta)),
      tenant_id: options.tenantId || "",
      workspace_id: "",
      organization_id: options.organizationId || "",
      region_id: "",
      session_id: meta.sessionId || "",
      correlation_id: meta.correlationId || "",
      duration_ms: meta.duration || 0,
    };
  }

  /**
   * Return a shallow copy of the metadata object with any known-sensitive key
   * redacted. Prevents a credential accidentally passed by a caller (e.g.
   * `metadata: { password }`) from being persisted in plaintext to ClickHouse.
   */
  private redactSensitiveMetadata(
    meta: Record<string, any>,
  ): Record<string, any> {
    const out: Record<string, any> = {};
    for (const [key, value] of Object.entries(meta)) {
      out[key] = SENSITIVE_METADATA_KEYS.has(key.toLowerCase())
        ? "[REDACTED]"
        : value;
    }
    return out;
  }

  // ─── PRIVATE: ENRICHMENT ────────────────────────────────────────────

  private async enrichWithOrganizationInfo(rows: any[]): Promise<any[]> {
    if (!this.dataSource || rows.length === 0) return rows;
    // Enrichment must NEVER wedge the request: cap it at 5s so a slow/stuck
    // PG pool degrades to un-enriched rows instead of a hanging endpoint.
    const withTimeout = <T>(p: Promise<T>): Promise<T> =>
      Promise.race([
        p,
        new Promise<T>((_, reject) =>
          setTimeout(() => reject(new Error("enrichment-timeout")), 5_000),
        ),
      ]);
    try {
      // ── Path 1: resolve via user_id join (users → organizations) ──
      // Also pull the actor's name so the UI can render "First Last (email)"
      // instead of a bare id/email — rows store an empty name at write time.
      const userIds = [...new Set(rows.map((r) => r.user_id).filter(Boolean))];
      const userOrgs: {
        user_id: string;
        first_name: string;
        last_name: string;
        organization_id: string;
        organization_name: string;
      }[] =
        userIds.length > 0
          ? await withTimeout(this.dataSource.query(
              // NOTE: users.firstName/lastName are quoted camelCase columns;
              // organization_id is snake_case. Alias to snake for the JS map.
              `SELECT u.id AS user_id, u."firstName" AS first_name, u."lastName" AS last_name,
                      u.organization_id::text AS organization_id, o.name AS organization_name
               FROM users u
               LEFT JOIN organizations o ON o.organization_id = u.organization_id
               WHERE u.id = ANY($1)`,
              [userIds],
            ))
          : [];

      const orgMap = new Map<string, { organization_id: string; organization_name: string }>();
      const userMap = new Map<string, { first_name: string; last_name: string }>();
      for (const row of userOrgs) {
        orgMap.set(row.user_id, {
          organization_id: row.organization_id || "",
          organization_name: row.organization_name || "",
        });
        userMap.set(row.user_id, {
          first_name: row.first_name || "",
          last_name: row.last_name || "",
        });
      }

      // ── Path 2: fallback — resolve via the row's own organization_id ──
      // Audit rows written with organization_id but a user_id that no longer
      // exists in PG (deleted user / re-seeded users) still get a name.
      const missingOrgIds = [
        ...new Set(
          rows
            .filter((r) => !orgMap.get(r.user_id)?.organization_name && r.organization_id)
            .map((r) => r.organization_id),
        ),
      ];
      const orgNames: { organization_id: string; name: string }[] =
        missingOrgIds.length > 0
          ? await withTimeout(this.dataSource.query(
              `SELECT organization_id::text AS organization_id, name FROM organizations WHERE organization_id::text = ANY($1)`,
              [missingOrgIds],
            ))
          : [];
      const nameByOrg = new Map(orgNames.map((o) => [o.organization_id, o.name]));

      return rows.map((row) => {
        const viaUser = orgMap.get(row.user_id);
        const orgId = row.organization_id || viaUser?.organization_id || "";
        const orgName =
          viaUser?.organization_name ||
          nameByOrg.get(orgId) ||
          "";
        const actor = userMap.get(row.user_id);
        return {
          ...row,
          // Backfill the actor name from PG when the stored row has none.
          user_first_name: row.user_first_name || actor?.first_name || "",
          user_last_name: row.user_last_name || actor?.last_name || "",
          organization_id: orgId,
          organization_name: orgName,
        };
      });
    } catch {
      return rows.map((r) => ({ ...r, organization_name: "" }));
    }
  }

  // ─── PRIVATE: MEMORY BUFFER ────────────────────────────────────────

  private pushToBuffer(row: AuditLogRow): void {
    this.memoryBuffer.push(row);
    if (this.memoryBuffer.length > MEMORY_BUFFER_MAX) {
      // Drop oldest entries
      this.memoryBuffer = this.memoryBuffer.slice(-MEMORY_BUFFER_MAX);
    }
  }

  private filterMemory(options: AuditQueryFilterOptions): AuditLogRow[] {
    return this.memoryBuffer.filter((row) => {
      // Tenant isolation FIRST — mirror `buildFilterClause`: an authenticated
      // caller only sees their own org's rows (plus org-less system/ingestion
      // rows). Without this the in-memory fallback leaks cross-tenant entries
      // during a ClickHouse outage.
      if (
        options.organizationId &&
        row.organization_id !== options.organizationId &&
        !(options.includeSystemRows && row.organization_id === "")
      )
        return false;
      if (options.userId && row.user_id !== options.userId) return false;
      if (
        options.userEmail &&
        !row.user_email.toLowerCase().includes(options.userEmail.toLowerCase())
      )
        return false;
      if (options.eventType && row.event_type !== options.eventType)
        return false;
      if (options.result && row.result !== options.result) return false;
      if (options.action && row.action !== options.action) return false;
      if (options.resource && row.resource !== options.resource) return false;
      if (options.startDate && row.timestamp < options.startDate) return false;
      if (options.endDate && row.timestamp > options.endDate) return false;
      if (options.search) {
        const s = options.search.toLowerCase();
        if (
          !row.action.toLowerCase().includes(s) &&
          !row.resource.toLowerCase().includes(s) &&
          !row.user_email.toLowerCase().includes(s)
        )
          return false;
      }
      return true;
    });
  }

  private queryMemory(
    options: AuditQueryFilterOptions & { limit?: number; offset?: number },
  ): AuditLogRow[] {
    const { limit = 50, offset = 0 } = options;
    const filtered = this.filterMemory(options);
    // Sort newest first (same as ClickHouse ORDER BY timestamp DESC)
    filtered.sort((a, b) => (b.timestamp > a.timestamp ? 1 : -1));
    return filtered.slice(offset, offset + limit);
  }

  private statisticsFromMemory(
    options: AuditQueryFilterOptions = {},
  ): Array<{
    event_type: string;
    result: string;
    count: number;
  }> {
    const map = new Map<string, number>();
    // Reuse the org-scoped (and otherwise filtered) buffer view so fallback
    // statistics never aggregate across tenants.
    for (const row of this.filterMemory(options)) {
      const key = `${row.event_type}|${row.result}`;
      map.set(key, (map.get(key) || 0) + 1);
    }
    return Array.from(map.entries()).map(([key, count]) => {
      const [event_type, result] = key.split("|");
      return { event_type, result, count };
    });
  }

  // ─── PRIVATE: FILTER CLAUSE (ClickHouse) ───────────────────────────

  private buildFilterClause(options: AuditQueryFilterOptions): {
    where: string;
    queryParams: Record<string, string | number>;
  } {
    const conditions: string[] = [];
    const queryParams: Record<string, string | number> = {};

    // Tenant isolation FIRST — an authenticated caller only ever sees their own
    // organization's audit trail (plus org-less system/ingestion rows). Mirrors
    // the org filter used by the dashboard graph query.
    if (options.organizationId) {
      conditions.push(
        options.includeSystemRows
          ? "(organization_id = {orgId:String} OR organization_id = '')"
          : "organization_id = {orgId:String}",
      );
      queryParams.orgId = options.organizationId;
    }

    if (options.userId) {
      conditions.push("user_id = {userId:String}");
      queryParams.userId = options.userId;
    }
    if (options.userEmail) {
      conditions.push("user_email LIKE {userEmail:String}");
      queryParams.userEmail = `%${options.userEmail}%`;
    }
    if (options.eventType) {
      conditions.push("event_type = {eventType:String}");
      queryParams.eventType = options.eventType;
    }
    if (options.result) {
      conditions.push("result = {qResult:String}");
      queryParams.qResult = options.result;
    }
    if (options.action) {
      conditions.push("action = {action:String}");
      queryParams.action = options.action;
    }
    if (options.resource) {
      conditions.push("resource = {resource:String}");
      queryParams.resource = options.resource;
    }
    if (options.startDate) {
      conditions.push(
        "timestamp >= parseDateTime64BestEffort({startDate:String}, 3)",
      );
      queryParams.startDate = options.startDate;
    }
    if (options.endDate) {
      conditions.push(
        "timestamp <= parseDateTime64BestEffort({endDate:String}, 3)",
      );
      queryParams.endDate = options.endDate;
    }
    if (options.search) {
      conditions.push(
        "(action LIKE {search:String} OR resource LIKE {search:String} OR user_email LIKE {search:String})",
      );
      queryParams.search = `%${options.search}%`;
    }

    return {
      where: conditions.length > 0 ? conditions.join(" AND ") : "1=1",
      queryParams,
    };
  }
}
