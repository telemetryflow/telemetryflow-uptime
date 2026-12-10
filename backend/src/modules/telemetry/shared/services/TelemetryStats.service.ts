import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { CacheService } from "@/shared/cache/cache.service";
import {
  resolveRollupTable,
  buildTimeConditions,
  recommendedStep,
} from "@/shared/clickhouse/resolve-rollup-table";
import { TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT } from "@/shared/constants/telemetry-limits";
import { normalizeMetricType } from "./metric-catalog-tables.util";

/**
 * Reusable telemetry statistics service.
 * Provides common ClickHouse query methods for metrics, logs, and traces
 * that can be injected into any controller or service.
 *
 * All table references use the dynamic database prefix via
 * `this.q(tableName)` → e.g. "telemetryflow_db.metrics"
 * to ensure queries always target the correct database.
 *
 * Aggregation queries (getMetricStats, getLogStats, getTraceStats) use
 * materialized views to minimise rows scanned.
 * Metadata queries (getMetricNames, getServiceNames, getMetricLabels)
 * use the raw base tables since they need row-level data.
 */

export type SignalType = "metrics" | "logs" | "traces";

/**
 * Metric Inventory — Fixed metrics per entity for tables without metric_name column.
 *
 * Trace RED:      rate, error_rate, avg, p50, p75, p90, p95, p99 = 8
 * Uptime:         status, response_time, availability = 3
 * Service Map:    health_score, uptime, avg_latency, error_rate, request_rate = 5
 * Network Node:   cpu_usage, memory_usage, disk_usage, network_in, network_out,
 *                 active_connections, request_rate, error_rate = 8
 * Network Conn:   bandwidth, latency, packet_loss, bytes_sent, bytes_received,
 *                 packets_sent, packets_received = 7
 */
// Recent window for listing available metric names. Names are stable and every
// collector reports at ≤60s intervals, so a 1h slice returns the full active set
// without a full-history DISTINCT scan. Verified on the demo cluster: the name
// count is identical from 1h→6h (4711 vs 4714) while runtime drops from ~38s to
// ~9s — the difference that keeps the query under the timeout (result cached 120s).
const METRIC_NAMES_LOOKBACK_HOURS = 1;

// Recent window for the facet label keys/values (getMetricLabels). Label keys are
// even more stable than metric names, and the arrayJoin(mapKeys)+groupUniqArray
// scan is heavier per row, so a tighter window keeps it fast. Verified on the
// demo cluster: the label-key count is identical at 15m/30m/1h (88) while runtime
// drops from ~25s (1h) to ~1–3s (30m) — enough to keep the Facets sidebar filled.
const METRIC_LABELS_LOOKBACK_MINUTES = 30;

const TRACE_METRICS_PER_SERVICE = 8;
const UPTIME_METRICS_PER_MONITOR = 3;
const SVCMAP_METRICS_PER_SERVICE = 5;
const NETNODE_METRICS_PER_NODE = 8;
const NETCONN_METRICS_PER_CONNECTION = 7;

export interface SignalStats {
  totalCount: number;
  errorCount: number;
  serviceCount: number;
  distinctNames: number;
}

export interface MetricStats {
  totalMetrics: number;
  totalDataPoints: number;
  activeSeries: number;
  avgRatePerMin: number;
  /** Previous period values — same duration shifted back (for trend calculation) */
  prevDataPoints?: number;
  prevActiveSeries?: number;
  prevAvgRatePerMin?: number;
}

export interface LogStats {
  totalLogs: number;
  errorCount: number;
  warnCount: number;
  serviceCount: number;
}

export interface TraceStats {
  totalTraces: number;
  errorCount: number;
  avgDurationMs: number;
  serviceCount: number;
}

@Injectable()
export class TelemetryStatsService {
  private readonly logger = new Logger(TelemetryStatsService.name);

  /** ClickHouse query guard — hard kill after 30s (stats are lightweight MV queries) */
  private readonly chSettings = {
    max_execution_time: 30,
    timeout_overflow_mode: "throw" as const,
  };

  // Metadata listing (metric names + facet labels) unions DISTINCT across ~24
  // base tables; standalone it runs in ~8s, but under concurrent ClickHouse load
  // it can exceed the 30s cap and throw → the endpoint returns [] and the Metrics
  // page blanks out. Give these specific queries more headroom.
  private readonly chMetaSettings = {
    max_execution_time: 55,
    timeout_overflow_mode: "throw" as const,
  };

  constructor(
    private readonly clickhouseService: ClickHouseService,
    private readonly cacheService: CacheService,
  ) {}

  /** Qualify a table name with the configured database prefix */
  private q(table: string): string {
    return this.clickhouseService.qualifyTable(table);
  }

  /** Build a cache key quantized to 60s buckets */
  private statsCacheKey(method: string, orgId?: string, startMs?: number, endMs?: number): string {
    const sb = Math.floor((startMs || 0) / 60000);
    const eb = Math.floor((endMs || 0) / 60000);
    return `telemetry:stats:${method}:${orgId || "all"}:${sb}:${eb}`;
  }

  /**
   * Get all distinct metric names from ClickHouse.
   * Uses dynamic table discovery to include ALL metric sources:
   * OTLP metrics, DB Monitoring (PostgreSQL, MySQL, ClickHouse, MongoDB, MSSQL, etc.),
   * Kubernetes, VM, and any other table with a `metric_name` column.
   */
  async getMetricNames(organizationId?: string): Promise<string[]> {
    const cacheKey = `telemetry:stats:metricNames:${organizationId || "all"}`;
    const cached = await this.cacheService.get<string[]>(cacheKey);
    if (cached && cached.length) return cached;
    const names = await this.executeGetMetricNames(organizationId);
    // Never cache an empty/failed result: a single transient ClickHouse timeout
    // would otherwise blank the Metrics page for the whole TTL. Only cache a real
    // non-empty list; an empty result falls through and retries next call.
    if (names.length) await this.cacheService.set(cacheKey, names, { ttl: 120 });
    return names;
  }

  private metricTableCache: string[] | null = null;
  private metricTableCacheAt = 0;
  private static readonly TABLE_DISCOVERY_TTL_MS = 60_000;

  /**
   * Discover all base tables in the configured DB that have a `metric_name` column.
   * This includes OTLP metrics + ALL DB Monitoring tables + K8s + VM, etc.
   */
  private async discoverMetricTables(): Promise<string[]> {
    const now = Date.now();
    if (
      this.metricTableCache &&
      now - this.metricTableCacheAt < TelemetryStatsService.TABLE_DISCOVERY_TTL_MS
    ) {
      return this.metricTableCache;
    }

    const client = this.clickhouseService.getClient();
    const db = this.clickhouseService.getDatabase();

    try {
      const result = await client.query({
        query: `
          SELECT DISTINCT table
          FROM system.columns
          WHERE database = {db:String}
            AND name = 'metric_name'
            -- Only tables that also have a 'timestamp' column, so the metric-name
            -- listing can apply a recent-window filter (else DISTINCT scans full
            -- history and times out — see executeGetMetricNames).
            AND table IN (
              SELECT table FROM system.columns
              WHERE database = {db:String} AND name = 'timestamp'
            )
            AND table NOT LIKE '.inner\\_%'
            AND table NOT LIKE 'mv\\_%'
            AND table NOT LIKE '%\\_1d'
            AND table NOT LIKE '%\\_1h'
            AND table NOT LIKE '%\\_1m'
            AND table NOT LIKE '%\\_5m'
            AND table NOT LIKE '%\\_15m'
            AND table NOT LIKE '%\\_6h'
            AND table NOT LIKE '%\\_target'
            AND table NOT LIKE '%\\_mv'
            AND table NOT IN ('exemplars', 'exemplars_15m', 'exemplars_1h', 'exemplars_5m',
                              'signal_correlations', 'anomaly_baselines', 'anomaly_events')
          ORDER BY table
        `,
        query_params: { db },
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });
      const rows = (await result.json()) as Array<{ table: string }>;
      const tables = rows.map((r) => `${db}.${r.table}`);
      this.metricTableCache = tables;
      this.metricTableCacheAt = now;
      this.logger.debug(`Discovered ${tables.length} metric tables for name listing: ${tables.join(", ")}`);
      return tables;
    } catch {
      this.logger.warn("Failed to discover metric tables, falling back to metrics table only");
      return [this.q("metrics")];
    }
  }

  private async executeGetMetricNames(organizationId?: string): Promise<string[]> {
    const client = this.clickhouseService.getClient();
    const tables = await this.discoverMetricTables();
    const hasOrg = organizationId && organizationId !== "";

    // Restrict each subquery to a recent window. Without it, `SELECT DISTINCT
    // metric_name` scans full history across ~24 tables (the `metrics` table
    // alone is tens of millions of rows) and blows past the query timeout →
    // the whole union throws → callers get an empty metric list ("Total Metrics"
    // empty). Metric names are stable, so a recent window returns the same set
    // in a fraction of the time (verified: 24h ≈ 47s vs 6h ≈ 12s on `metrics`).
    // now64(3) (not now()) is required so DateTime64 part-pruning kicks in.
    const timeClause = `timestamp >= now64(3) - INTERVAL ${METRIC_NAMES_LOOKBACK_HOURS} HOUR`;
    const unions = tables
      .map((tbl) => {
        const where = hasOrg
          ? `WHERE organization_id = {organizationId:String} AND ${timeClause}`
          : `WHERE ${timeClause}`;
        return `SELECT DISTINCT metric_name FROM ${tbl} ${where}`;
      })
      .join("\n      UNION ALL\n      ");

    const sql = `
      SELECT DISTINCT metric_name
      FROM (${unions})
      ORDER BY metric_name
      LIMIT ${TELEMETRYFLOW_SOFT_LIMIT}
    `;

    const queryParams: Record<string, string> = {};
    if (hasOrg) queryParams.organizationId = organizationId;

    try {
      const result = await client.query({
        query: sql,
        query_params: queryParams,
        format: "JSONEachRow",
        clickhouse_settings: this.chMetaSettings,
      });
      const rows = (await result.json()) as { metric_name: string }[];
      return rows.map((r) => r.metric_name);
    } catch (err) {
      this.logger.error(`getMetricNames failed: ${err}`);
      return [];
    }
  }

  /**
   * Find which metric tables contain the given metric name.
   * Returns qualified table names (e.g. ["telemetryflow_db.metrics", "telemetryflow_db.vm_metrics"]).
   * Used by the Metrics Explorer to query the correct table when a metric
   * lives outside the generic `metrics` table.
   */
  // metric→table routing is stable; cache it so repeat/refresh chart queries skip
  // the cross-table probe entirely (60s TTL).
  private metricTableRouteCache = new Map<string, { tables: string[]; at: number }>();
  private static readonly ROUTE_CACHE_TTL_MS = 60_000;

  async findMetricTables(
    metricName: string,
    organizationId?: string,
  ): Promise<string[]> {
    const cacheKey = `${organizationId || "all"}:${metricName}`;
    const cached = this.metricTableRouteCache.get(cacheKey);
    if (
      cached &&
      cached.tables.length &&
      Date.now() - cached.at < TelemetryStatsService.ROUTE_CACHE_TTL_MS
    ) {
      return cached.tables;
    }
    const tables = await this.discoverMetricTables();
    const hasOrg = organizationId && organizationId !== "";
    const queryParams: Record<string, string> = { metricName };
    if (hasOrg) queryParams.organizationId = organizationId;

    const orgClause = hasOrg
      ? "AND organization_id = {organizationId:String}"
      : "";

    // Recent-time filter — this runs on EVERY range query to route a metric to
    // its table (e.g. k8s.* → kubernetes_metrics). Without it each subquery's
    // `WHERE metric_name = X LIMIT 1` can scan full history across ~25 tables,
    // adding ~10s to every chart query under load. A metric that's being charted
    // is active, so a recent window finds it fast (part-pruned via now64(3)).
    const timeClause = `AND timestamp >= now64(3) - INTERVAL ${METRIC_NAMES_LOOKBACK_HOURS} HOUR`;

    const unions = tables
      .map(
        (tbl) =>
          `SELECT '${tbl}' AS tbl FROM ${tbl} WHERE metric_name = {metricName:String} ${orgClause} ${timeClause} LIMIT 1`,
      )
      .join("\n      UNION ALL\n      ");

    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: `SELECT DISTINCT tbl FROM (${unions})`,
        query_params: queryParams,
        format: "JSONEachRow",
        clickhouse_settings: this.chMetaSettings,
      });
      const rows = (await result.json()) as { tbl: string }[];
      const resolved = rows.map((r) => r.tbl);
      if (resolved.length) {
        this.metricTableRouteCache.set(cacheKey, {
          tables: resolved,
          at: Date.now(),
        });
      }
      return resolved;
    } catch (err) {
      this.logger.error(`findMetricTables failed: ${err}`);
      return [];
    }
  }

  /**
   * Get metrics overview stats (total data points, active series, avg rate).
   *
   * Counts metrics dynamically across ALL 9 signal sources in ClickHouse:
   *
   * | Source                       | Count Method                          | Multiplier |
   * |------------------------------|---------------------------------------|------------|
   * | OTLP metrics                 | uniqExact(metric_name)                | ×1         |
   * | Trace-derived RED            | uniqExact(service_name)               | ×8         |
   * | Log-derived volume           | uniqExact(service_name, severity_text)| ×1         |
   * | Kubernetes metrics           | uniqExact(metric_name)                | ×1         |
   * | VM metrics                   | uniqExact(metric_name)                | ×1         |
   * | Uptime checks                | uniqExact(monitor_id)                 | ×3         |
   * | Service Map metrics          | uniqExact(service_id)                 | ×5         |
   * | Network Map traffic (nodes)  | uniqExact(node_id)                    | ×8         |
   * | Network Map connections      | uniqExact(connection_id)              | ×7         |
   */
  async getMetricStats(
    organizationId?: string,
    startMs?: number,
    endMs?: number,
  ): Promise<MetricStats> {
    const cacheKey = this.statsCacheKey("metric", organizationId, startMs, endMs);
    return this.cacheService.getOrSet(cacheKey, () => this.executeMetricStats(organizationId, startMs, endMs), { ttl: 60 });
  }

  private async executeMetricStats(
    organizationId?: string,
    startMs?: number,
    endMs?: number,
  ): Promise<MetricStats> {
    const client = this.clickhouseService.getClient();
    const now = Date.now();
    // Floor to integers — ClickHouse UInt64 params reject decimals
    const start = Math.floor(startMs || now - 3600000);
    const end = Math.floor(endMs || now);

    const hasOrg = organizationId && organizationId !== "";
    const orgFilter = hasOrg
      ? "AND organization_id = {organizationId:String}"
      : "";

    // Previous period: same duration shifted back
    const duration = end - start;
    const prevStart = start - duration;
    const prevEnd = start;

    const params: Record<string, string> = {
      startMs: String(start),
      endMs: String(end),
      prevStartMs: String(prevStart),
      prevEndMs: String(prevEnd),
    };
    if (hasOrg) params.organizationId = organizationId;

    // Standard time filter for raw tables (timestamp column)
    const rawTime = `timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
      AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})`;

    // Previous period raw time filter
    const prevRawTime = `timestamp >= fromUnixTimestamp64Milli({prevStartMs:UInt64})
      AND timestamp <= fromUnixTimestamp64Milli({prevEndMs:UInt64})`;

    // Uptime uses checked_at instead of timestamp
    const uptimeTime = `checked_at >= fromUnixTimestamp64Milli({startMs:UInt64})
      AND checked_at <= fromUnixTimestamp64Milli({endMs:UInt64})`;

    // ── 0. OTLP data points (uses MV for speed) ─────────────────
    const step = recommendedStep(start, end);
    const rollup = resolveRollupTable("metrics", step);
    const [timeFrom, timeTo] = buildTimeConditions(rollup);
    const countExpr = !rollup.isMaterializedView
      ? "count()"
      : rollup.engineType === "summing"
        ? "sum(count)"
        : "countMerge(count)";

    // Previous period MV time conditions (use prev params)
    const prevMvTimeFrom = rollup.isMaterializedView
      ? `${rollup.timestampCol} >= fromUnixTimestamp64Milli({prevStartMs:UInt64})`
      : `timestamp >= fromUnixTimestamp64Milli({prevStartMs:UInt64})`;
    const prevMvTimeTo = rollup.isMaterializedView
      ? `${rollup.timestampCol} <= fromUnixTimestamp64Milli({prevEndMs:UInt64})`
      : `timestamp <= fromUnixTimestamp64Milli({prevEndMs:UInt64})`;

    const queries = [
      // [0] Data points from OTLP metrics MV
      `SELECT ${countExpr} as v FROM ${this.q(rollup.table)}
       WHERE ${timeFrom} AND ${timeTo} ${orgFilter}`,

      // [1] OTLP metric names + active series (raw table)
      `SELECT uniqExact(metric_name) as v, uniq(metric_name, metric_attributes) as active_series
       FROM ${this.q("metrics")} WHERE ${rawTime} ${orgFilter}`,

      // [2] Trace-derived: 8 RED metrics per service
      `SELECT uniqExact(service_name) as v FROM ${this.q("traces")}
       WHERE ${rawTime} AND service_name != '' ${orgFilter}`,

      // [3] Log-derived: 1 volume metric per (service, severity) pair
      `SELECT uniqExact(service_name, severity_text) as v FROM ${this.q("logs")}
       WHERE ${rawTime} AND service_name != '' ${orgFilter}`,

      // [4] Kubernetes: distinct metric names
      `SELECT uniqExact(metric_name) as v FROM ${this.q("kubernetes_metrics")}
       WHERE ${rawTime} ${orgFilter}`,

      // [5] VM: distinct metric names
      `SELECT uniqExact(metric_name) as v FROM ${this.q("vm_metrics")}
       WHERE ${rawTime} ${orgFilter}`,

      // [6] Uptime: 3 metrics per monitor (status, response_time, availability)
      `SELECT uniqExact(monitor_id) as v FROM ${this.q("uptime_checks")}
       WHERE ${uptimeTime} ${orgFilter}`,

      // [7] Service Map: 5 metrics per service
      `SELECT uniqExact(service_id) as v FROM ${this.q("service_map_metrics")}
       WHERE ${rawTime} ${orgFilter}`,

      // [8] Network nodes: 8 metrics per node
      `SELECT uniqExact(node_id) as v FROM ${this.q("network_map_traffic")}
       WHERE ${rawTime} ${orgFilter}`,

      // [9] Network connections: 7 metrics per connection
      `SELECT uniqExact(connection_id) as v FROM ${this.q("network_map_connection_metrics")}
       WHERE ${rawTime} ${orgFilter}`,

      // [10] Raw table data point count (fallback when MV is empty)
      `SELECT count() as v FROM ${this.q("metrics")} WHERE ${rawTime} ${orgFilter}`,

      // [11] Previous period: data points from MV
      `SELECT ${countExpr} as v FROM ${this.q(rollup.table)}
       WHERE ${prevMvTimeFrom} AND ${prevMvTimeTo} ${orgFilter}`,

      // [12] Previous period: data points from raw table (fallback)
      `SELECT count() as v, uniq(metric_name, metric_attributes) as active_series
       FROM ${this.q("metrics")} WHERE ${prevRawTime} ${orgFilter}`,
    ];

    try {
      const fmt = "JSONEachRow" as const;
      const settled = await Promise.allSettled(
        queries.map((sql) =>
          client.query({ query: sql, query_params: params, format: fmt, clickhouse_settings: this.chSettings }),
        ),
      );

      // Consume all JSON results once (streams are single-read)
      const rows: any[][] = await Promise.all(
        settled.map(async (r) => {
          if (r.status !== "fulfilled") return [];
          try {
            return (await r.value.json()) as any[];
          } catch {
            return [];
          }
        }),
      );

      const v = (idx: number, field = "v"): number =>
        Number(rows[idx]?.[0]?.[field]) || 0;

      const mvDataPoints    = v(0);
      const rawDataPoints   = v(10);
      const otlpMetrics     = v(1);
      const activeSeries    = v(1, "active_series");
      const traceServices   = v(2);
      const logPairs        = v(3);
      const k8sMetrics      = v(4);
      const vmMetrics       = v(5);
      const uptimeMonitors  = v(6);
      const svcMapServices  = v(7);
      const netNodes        = v(8);
      const netConns        = v(9);

      // Use MV data points if available, fall back to raw table
      const dataPoints = mvDataPoints > 0 ? mvDataPoints : rawDataPoints;

      // Previous period: MV first, raw fallback
      const prevMvDataPoints  = v(11);
      const prevRawDataPoints = v(12);
      const prevDataPoints    = prevMvDataPoints > 0 ? prevMvDataPoints : prevRawDataPoints;
      const prevActiveSeries  = v(12, "active_series");

      // Dynamic total = sum across all signal sources
      const totalMetrics =
        otlpMetrics +
        traceServices * TRACE_METRICS_PER_SERVICE +
        logPairs +
        k8sMetrics +
        vmMetrics +
        uptimeMonitors * UPTIME_METRICS_PER_MONITOR +
        svcMapServices * SVCMAP_METRICS_PER_SERVICE +
        netNodes * NETNODE_METRICS_PER_NODE +
        netConns * NETCONN_METRICS_PER_CONNECTION;

      this.logger.debug(
        `Metric inventory: otlp=${otlpMetrics} trace=${traceServices}×8=${traceServices * 8} ` +
        `log_pairs=${logPairs} k8s=${k8sMetrics} vm=${vmMetrics} ` +
        `uptime=${uptimeMonitors}×3=${uptimeMonitors * 3} ` +
        `svcmap=${svcMapServices}×5=${svcMapServices * 5} ` +
        `net_nodes=${netNodes}×8=${netNodes * 8} ` +
        `net_conns=${netConns}×7=${netConns * 7} → total=${totalMetrics} ` +
        `dataPoints=${dataPoints} (mv=${mvDataPoints}, raw=${rawDataPoints})`,
      );

      const durationMinutes = Math.max((end - start) / 60000, 1);
      const avgRatePerMin = Math.round(dataPoints / durationMinutes);
      const prevAvgRatePerMin = Math.round(prevDataPoints / durationMinutes);

      return {
        totalMetrics,
        totalDataPoints: dataPoints,
        activeSeries,
        avgRatePerMin,
        prevDataPoints,
        prevActiveSeries,
        prevAvgRatePerMin,
      };
    } catch (err) {
      this.logger.error(`getMetricStats failed: ${err}`);
      return {
        totalMetrics: 0,
        totalDataPoints: 0,
        activeSeries: 0,
        avgRatePerMin: 0,
      };
    }
  }

  /**
   * Get log overview stats.
   *
   * Uses materialized views for total_logs count.
   * Falls back to raw table for error/warn breakdown and service count
   * (MVs group by severity_text but don't store countIf for specific levels).
   */
  async getLogStats(
    organizationId?: string,
    startMs?: number,
    endMs?: number,
  ): Promise<LogStats> {
    const cacheKey = this.statsCacheKey("log", organizationId, startMs, endMs);
    return this.cacheService.getOrSet(cacheKey, () => this.executeLogStats(organizationId, startMs, endMs), { ttl: 60 });
  }

  private async executeLogStats(
    organizationId?: string,
    startMs?: number,
    endMs?: number,
  ): Promise<LogStats> {
    const client = this.clickhouseService.getClient();
    const now = Date.now();
    // Floor to integers — ClickHouse UInt64 params reject decimals
    const start = Math.floor(startMs || now - 3600000);
    const end = Math.floor(endMs || now);

    const hasOrg = organizationId && organizationId !== "";
    const orgFilter = hasOrg
      ? "AND organization_id = {organizationId:String}"
      : "";

    // Use MV for total + per-severity counts
    const step = recommendedStep(start, end);
    const rollup = resolveRollupTable("logs", step);
    const [timeFrom, timeTo] = buildTimeConditions(rollup);

    const params: Record<string, string> = {
      startMs: String(start),
      endMs: String(end),
    };
    if (hasOrg) params.organizationId = organizationId;

    if (rollup.isMaterializedView) {
      const mvTable = this.q(rollup.table);
      // MV has severity_text + count columns — aggregate per severity
      const sql = `
        SELECT
          severity_text,
          sum(count) as cnt
        FROM ${mvTable}
        WHERE ${timeFrom} AND ${timeTo} ${orgFilter}
        GROUP BY severity_text
      `;

      // Service count via MV — DISTINCT on service_name column
      const svcSql = `
        SELECT count(DISTINCT service_name) as service_count
        FROM ${mvTable}
        WHERE ${timeFrom} AND ${timeTo} ${orgFilter}
      `;

      try {
        const [sevResult, svcResult] = await Promise.all([
          client.query({ query: sql, query_params: params, format: "JSONEachRow" }),
          client.query({ query: svcSql, query_params: params, format: "JSONEachRow" }),
        ]);

        const sevRows = (await sevResult.json()) as any[];
        const svcRows = (await svcResult.json()) as any[];

        let totalLogs = 0;
        let errorCount = 0;
        let warnCount = 0;
        for (const row of sevRows) {
          const cnt = Number(row.cnt) || 0;
          totalLogs += cnt;
          if (row.severity_text === "ERROR") errorCount = cnt;
          if (row.severity_text === "WARN" || row.severity_text === "WARNING") warnCount += cnt;
        }

        return {
          totalLogs,
          errorCount,
          warnCount,
          serviceCount: Number(svcRows[0]?.service_count) || 0,
        };
      } catch (err) {
        this.logger.error(`getLogStats (MV) failed: ${err}`);
        return { totalLogs: 0, errorCount: 0, warnCount: 0, serviceCount: 0 };
      }
    }

    // Fallback: raw table query
    const sql = `
      SELECT
        count() as total_logs,
        countIf(severity_text = 'ERROR') as error_count,
        countIf(severity_text = 'WARN' OR severity_text = 'WARNING') as warn_count,
        uniqExact(service_name) as service_count
      FROM ${this.q("logs")}
      WHERE timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
        AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
        ${orgFilter}
    `;

    try {
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });
      const rows = (await result.json()) as any[];
      const row = rows[0] || {};

      return {
        totalLogs: Number(row.total_logs) || 0,
        errorCount: Number(row.error_count) || 0,
        warnCount: Number(row.warn_count) || 0,
        serviceCount: Number(row.service_count) || 0,
      };
    } catch (err) {
      this.logger.error(`getLogStats failed: ${err}`);
      return { totalLogs: 0, errorCount: 0, warnCount: 0, serviceCount: 0 };
    }
  }

  /**
   * Get trace overview stats.
   *
   * Uses materialized views for total count and avg duration.
   * Falls back to raw table for error breakdown and service count.
   */
  async getTraceStats(
    organizationId?: string,
    startMs?: number,
    endMs?: number,
    filters?: { serviceName?: string; operationName?: string; statusCode?: string; minDuration?: number; maxDuration?: number },
  ): Promise<TraceStats> {
    const filterSuffix = filters
      ? `:${filters.serviceName || ""}:${filters.operationName || ""}:${filters.statusCode || ""}:${filters.minDuration || ""}:${filters.maxDuration || ""}`
      : "";
    const cacheKey = this.statsCacheKey("trace", organizationId, startMs, endMs) + filterSuffix;
    return this.cacheService.getOrSet(cacheKey, () => this.executeTraceStats(organizationId, startMs, endMs, filters), { ttl: 60 });
  }

  private async executeTraceStats(
    organizationId?: string,
    startMs?: number,
    endMs?: number,
    filters?: { serviceName?: string; operationName?: string; statusCode?: string; minDuration?: number; maxDuration?: number },
  ): Promise<TraceStats> {
    const client = this.clickhouseService.getClient();
    const now = Date.now();
    // Floor to integers — ClickHouse UInt64 params reject decimals
    const start = Math.floor(startMs || now - 3600000);
    const end = Math.floor(endMs || now);

    const hasOrg = organizationId && organizationId !== "";
    const orgFilter = hasOrg
      ? "AND organization_id = {organizationId:String}"
      : "";

    // Build optional filter clauses from trace filters
    let traceFilterClauses = "";
    const params: Record<string, string> = {
      startMs: String(start),
      endMs: String(end),
    };
    if (hasOrg) params.organizationId = organizationId;

    if (filters?.serviceName) {
      params.f_svc = filters.serviceName;
      traceFilterClauses += " AND service_name = {f_svc:String}";
    }
    if (filters?.operationName) {
      params.f_op = filters.operationName;
      traceFilterClauses += " AND span_name = {f_op:String}";
    }
    if (filters?.statusCode) {
      params.f_status = filters.statusCode;
      traceFilterClauses += " AND status_code = {f_status:String}";
    }
    if (filters?.minDuration != null) {
      params.f_minDur = String(filters.minDuration * 1_000_000); // ms → ns
      traceFilterClauses += " AND duration_ns >= {f_minDur:UInt64}";
    }
    if (filters?.maxDuration != null) {
      params.f_maxDur = String(filters.maxDuration * 1_000_000); // ms → ns
      traceFilterClauses += " AND duration_ns <= {f_maxDur:UInt64}";
    }

    const step = recommendedStep(start, end);
    const rollup = resolveRollupTable("traces", step);
    const [timeFrom, timeTo] = buildTimeConditions(rollup);

    // When filters are active, skip MV (may not have all filter columns) and use raw table
    const hasTraceFilters = traceFilterClauses.length > 0;

    if (!hasTraceFilters && rollup.isMaterializedView && rollup.engineType === "aggregating") {
      const mvTable = this.q(rollup.table);
      // MV has status_code column — aggregate per status_code for error count
      const sql = `
        SELECT
          status_code,
          countMerge(count) as cnt
        FROM ${mvTable}
        WHERE ${timeFrom} AND ${timeTo} ${orgFilter}
        GROUP BY status_code
      `;

      // Avg duration from MV
      const avgSql = `
        SELECT avgMerge(avg_duration_ns) / 1000000 as avg_duration_ms
        FROM ${mvTable}
        WHERE ${timeFrom} AND ${timeTo} ${orgFilter}
      `;

      // Service count via MV — DISTINCT on service_name column
      const svcSql = `
        SELECT count(DISTINCT service_name) as service_count
        FROM ${mvTable}
        WHERE ${timeFrom} AND ${timeTo} ${orgFilter}
      `;

      try {
        const [statusResult, avgResult, svcResult] = await Promise.all([
          client.query({ query: sql, query_params: params, format: "JSONEachRow" }),
          client.query({ query: avgSql, query_params: params, format: "JSONEachRow" }),
          client.query({ query: svcSql, query_params: params, format: "JSONEachRow" }),
        ]);

        const statusRows = (await statusResult.json()) as any[];
        const avgRows = (await avgResult.json()) as any[];
        const svcRows = (await svcResult.json()) as any[];

        let totalTraces = 0;
        let errorCount = 0;
        for (const row of statusRows) {
          const cnt = Number(row.cnt) || 0;
          totalTraces += cnt;
          if (row.status_code === "ERROR") errorCount = cnt;
        }

        return {
          totalTraces,
          errorCount,
          avgDurationMs: Math.round(Number(avgRows[0]?.avg_duration_ms) || 0),
          serviceCount: Number(svcRows[0]?.service_count) || 0,
        };
      } catch (err) {
        this.logger.error(`getTraceStats (MV) failed: ${err}`);
        return { totalTraces: 0, errorCount: 0, avgDurationMs: 0, serviceCount: 0 };
      }
    }

    // Fallback: raw table query (also used when filters are active)
    const sql = `
      SELECT
        count() as total_traces,
        countIf(status_code = 'ERROR') as error_count,
        avg(duration_ns) / 1000000 as avg_duration_ms,
        uniqExact(service_name) as service_count
      FROM ${this.q("traces")}
      WHERE timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
        AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
        ${orgFilter}
        ${traceFilterClauses}
    `;

    try {
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });
      const rows = (await result.json()) as any[];
      const row = rows[0] || {};

      return {
        totalTraces: Number(row.total_traces) || 0,
        errorCount: Number(row.error_count) || 0,
        avgDurationMs: Math.round(Number(row.avg_duration_ms) || 0),
        serviceCount: Number(row.service_count) || 0,
      };
    } catch (err) {
      this.logger.error(`getTraceStats failed: ${err}`);
      return {
        totalTraces: 0,
        errorCount: 0,
        avgDurationMs: 0,
        serviceCount: 0,
      };
    }
  }

  /**
   * Get distinct service names across all signals.
   * Uses MVs (6h rollup) — service_name is a GROUP BY column in all MVs.
   */
  async getServiceNames(organizationId?: string): Promise<string[]> {
    const cacheKey = `telemetry:stats:serviceNames:${organizationId || "all"}`;
    return this.cacheService.getOrSet(cacheKey, () => this.executeGetServiceNames(organizationId), { ttl: 120 });
  }

  private async executeGetServiceNames(organizationId?: string): Promise<string[]> {
    const client = this.clickhouseService.getClient();

    const hasOrg = organizationId && organizationId !== "";
    const orgFilter = hasOrg
      ? "WHERE organization_id = {organizationId:String} AND service_name != ''"
      : "WHERE service_name != ''";

    // Use 6h MVs (largest interval) for minimal row scan
    const metricsRollup = resolveRollupTable("metrics", 21600);
    const logsRollup = resolveRollupTable("logs", 21600);
    const tracesRollup = resolveRollupTable("traces", 21600);

    const sql = `
      SELECT DISTINCT service_name FROM (
        SELECT DISTINCT service_name FROM ${this.q(metricsRollup.table)} ${orgFilter}
        UNION ALL
        SELECT DISTINCT service_name FROM ${this.q(logsRollup.table)} ${orgFilter}
        UNION ALL
        SELECT DISTINCT service_name FROM ${this.q(tracesRollup.table)} ${orgFilter}
      )
      ORDER BY service_name
      LIMIT ${TELEMETRYFLOW_SOFT_LIMIT}
    `;

    const params: Record<string, string> = {};
    if (hasOrg) params.organizationId = organizationId;

    try {
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });
      const rows = (await result.json()) as { service_name: string }[];
      return rows.map((r) => r.service_name);
    } catch (err) {
      this.logger.error(`getServiceNames failed: ${err}`);
      return [];
    }
  }

  /**
   * Get metric metadata (name, type, unit) for all or specific metrics.
   * Uses raw table — needs row-level attribute data.
   */
  async getMetricMetadata(
    organizationId?: string,
    metricName?: string,
  ): Promise<{ name: string; type: string; help: string; unit: string }[]> {
    const client = this.clickhouseService.getClient();

    const conditions: string[] = [];
    const params: Record<string, string> = {};

    const hasOrg = organizationId && organizationId !== "";
    if (hasOrg) {
      conditions.push("organization_id = {organizationId:String}");
      params.organizationId = organizationId as string;
    }
    if (metricName) {
      conditions.push("metric_name = {metricName:String}");
      params.metricName = metricName;
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // Metadata scans only the OTLP `metrics` table (fast, no time bound needed).
    // Cross-table Type/Unit for non-OTLP metrics (db_*/vm/k8s) is supplied by
    // queryMetricsCatalog, which is scoped to the user's window; the explorer
    // merges `meta.type || catalog.metricType`. Unioning every table here would
    // force an unbounded scan of the 120M+ row db_* tables — too slow.
    const sql = `
      SELECT
        metric_name as name,
        any(metric_type) as type,
        any(unit) as unit
      FROM ${this.q("metrics")}
      ${whereClause}
      GROUP BY metric_name
      ORDER BY metric_name
      LIMIT ${TELEMETRYFLOW_SOFT_LIMIT}
    `;

    try {
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });
      const rows = (await result.json()) as any[];
      return rows.map((row: any) => ({
        name: row.name,
        type: normalizeMetricType(row.type) || "gauge",
        help: `Metric ${row.name}`,
        unit: row.unit || "",
      }));
    } catch (err) {
      this.logger.error(`getMetricMetadata failed: ${err}`);
      return [];
    }
  }

  /**
   * Get label names and values for a metric.
   * Uses raw table — needs row-level attribute data.
   */
  async getMetricLabels(
    organizationId?: string,
    metricName?: string,
  ): Promise<{ labels: string[]; values: Record<string, string[]> }> {
    const client = this.clickhouseService.getClient();

    const conditions: string[] = [];
    const params: Record<string, string> = {};

    // Recent-window filter — same reason as getMetricNames: without it, the
    // arrayJoin(mapKeys(metric_attributes)) + groupUniqArray scan runs over the
    // full history of the (tens-of-millions-of-rows) metrics table, exceeds the
    // query timeout, and the catch returns {} → the Facets sidebar shows
    // "No matching facets". Label keys/values are stable within a recent window.
    // now64(3) (not now()) so DateTime64 part-pruning applies.
    conditions.push(
      `timestamp >= now64(3) - INTERVAL ${METRIC_LABELS_LOOKBACK_MINUTES} MINUTE`,
    );

    const hasOrg = organizationId && organizationId !== "";
    if (hasOrg) {
      conditions.push("organization_id = {organizationId:String}");
      params.organizationId = organizationId;
    }
    if (metricName) {
      conditions.push("metric_name = {metricName:String}");
      params.metricName = metricName;
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const sql = `
      SELECT
        arrayJoin(mapKeys(metric_attributes)) as label_name,
        groupUniqArray(metric_attributes[label_name]) as label_values
      FROM ${this.q("metrics")}
      ${whereClause}
      GROUP BY label_name
      ORDER BY label_name
      LIMIT ${TELEMETRYFLOW_SOFT_LIMIT}
    `;

    try {
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chMetaSettings,
      });
      const rows = (await result.json()) as any[];

      const labels: string[] = rows.map((r: any) => r.label_name);
      const values: Record<string, string[]> = {};
      for (const row of rows) {
        values[row.label_name] = row.label_values || [];
      }

      return { labels, values };
    } catch (err) {
      this.logger.error(`getMetricLabels failed: ${err}`);
      return { labels: [], values: {} };
    }
  }
}
