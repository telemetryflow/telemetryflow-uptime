import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { CacheService } from "@/shared/cache/cache.service";
import { resolveRollupTable, buildTimeConditions, recommendedStep } from "@/shared/clickhouse/resolve-rollup-table";
import { PaginatedResponseDto } from "@/shared/dto/pagination.dto";
import { TELEMETRYFLOW_SOFT_LIMIT } from "@/shared/constants/telemetry-limits";
import {
  discoverMetricTables,
  buildNormalizedMetricUnion,
  normalizeMetricType,
  rollupFor,
} from "./metric-catalog-tables.util";

/**
 * Reusable telemetry table service.
 * Provides paginated ClickHouse queries for metrics, logs, and traces
 * that return data ready for datatable display.
 */

export type TableSignalType = "metrics" | "logs" | "traces";

export interface TableQueryParams {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  startMs?: number;
  endMs?: number;
  organizationId?: string;
}

export interface MetricsTableFilter extends TableQueryParams {
  metricName?: string;
  serviceName?: string;
  metricType?: string;
}

export interface LogsTableFilter extends TableQueryParams {
  query?: string;
  severityLevels?: string[];
  services?: string[];
  traceId?: string;
  // TFQL resource attribute filters
  resourceFilters?: Record<string, string>;
}

export interface TracesTableFilter extends TableQueryParams {
  serviceName?: string;
  spanName?: string;
  statusCode?: string;
  minDurationMs?: number;
  maxDurationMs?: number;
}

export interface MetricTableRow {
  timestamp: string;
  metricName: string;
  value: number;
  metricType: string;
  unit: string;
  serviceName: string;
  attributes: Record<string, string>;
}

/**
 * One row of the metrics catalog: a per-metric summary aggregated across the
 * selected time window (distinct series count + latest sample).
 */
export interface MetricCatalogRow {
  metricName: string;
  metricType: string;
  unit: string;
  /** Distinct time-series (label-set) count for this metric name. */
  cardinality: number;
  /** Latest sample value in the window. */
  lastValue: number;
  /** Timestamp of the latest sample (ClickHouse DateTime string). */
  lastTimestamp: string;
  /** Real per-metric sample-count histogram over the window (fixed buckets) for
   *  the datatable Trend sparkline — same technique as logs pattern volume. */
  histogram: number[];
}

export interface LogTableRow {
  id: string;
  timestamp: string;
  severityText: string;
  severityNumber: number;
  serviceName: string;
  body: string;
  traceId?: string;
  spanId?: string;
  attributes: Record<string, string>;
  resource: Record<string, string>;
}

export interface TraceTableRow {
  traceId: string;
  spanId: string;
  timestamp: string;
  serviceName: string;
  spanName: string;
  durationMs: number;
  statusCode: string;
  spanKind: string;
  attributes: Record<string, string>;
}

@Injectable()
export class TelemetryTableService {
  private readonly logger = new Logger(TelemetryTableService.name);

  /** ClickHouse query guard — hard kill after 60s (table queries scan raw data) */
  private readonly chSettings = {
    max_execution_time: 60,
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

  /**
   * Paginated metrics table query.
   */
  async queryMetricsTable(
    filter: MetricsTableFilter = {},
  ): Promise<PaginatedResponseDto<MetricTableRow>> {
    const page = filter.page || 1;
    const pageSize = Math.min(filter.pageSize || 20, 100);
    const offset = (page - 1) * pageSize;
    const now = Date.now();
    const startMs = filter.startMs || now - 3600000;
    const endMs = filter.endMs || now;

    const { conditions, params } = this.buildBaseConditions(
      filter.organizationId,
      startMs,
      endMs,
    );

    if (filter.metricName) {
      conditions.push("metric_name = {metricName:String}");
      params.metricName = filter.metricName;
    }
    if (filter.serviceName) {
      conditions.push("service_name = {serviceName:String}");
      params.serviceName = filter.serviceName;
    }
    if (filter.metricType) {
      conditions.push("metric_type = {metricType:UInt8}");
      params.metricType = filter.metricType;
    }

    const whereClause = conditions.join(" AND ");
    const orderBy = this.buildOrderBy(
      filter.sortBy || "timestamp",
      filter.sortOrder || "desc",
      ["timestamp", "metric_name", "value", "service_name", "metric_type"],
    );

    params.limit = String(pageSize);
    params.offset = String(offset);

    try {
      const client = this.clickhouseService.getClient();

      // Count via MV for efficiency; data from raw table for row-level detail
      const step = recommendedStep(startMs, endMs);
      const countRollup = resolveRollupTable("metrics", step);
      const [ctFrom, ctTo] = buildTimeConditions(countRollup);
      const countOrgCond = filter.organizationId && filter.organizationId !== ""
        ? "AND organization_id = {organizationId:String}" : "";
      const countMetricCond = filter.metricName ? "AND metric_name = {metricName:String}" : "";
      const countSvcCond = filter.serviceName ? "AND service_name = {serviceName:String}" : "";
      const countExpr = !countRollup.isMaterializedView
        ? "count()"
        : countRollup.engineType === "summing"
          ? "sum(count)"
          : "countMerge(count)";
      const countSql = `SELECT ${countExpr} as total FROM ${this.q(countRollup.table)} WHERE ${ctFrom} AND ${ctTo} ${countOrgCond} ${countMetricCond} ${countSvcCond}`;

      const [countResult, dataResult] = await Promise.all([
        client.query({
          query: countSql,
          query_params: params,
          format: "JSONEachRow",
          clickhouse_settings: this.chSettings,
        }),
        client.query({
          query: `
            SELECT
              timestamp,
              metric_name,
              value,
              metric_type,
              unit,
              service_name,
              metric_attributes
            FROM ${this.q("metrics")}
            WHERE ${whereClause}
            ORDER BY ${orderBy}
            LIMIT {limit:UInt32} OFFSET {offset:UInt32}
          `,
          query_params: params,
          format: "JSONEachRow",
          clickhouse_settings: this.chSettings,
        }),
      ]);

      const countRows = (await countResult.json()) as any[];
      const total = Number(countRows[0]?.total) || 0;

      const rawRows = (await dataResult.json()) as any[];
      const data: MetricTableRow[] = rawRows.map((row) => ({
        timestamp: String(row.timestamp),
        metricName: row.metric_name || "",
        value: Number(row.value) || 0,
        metricType: this.mapMetricType(row.metric_type),
        unit: row.unit || "",
        serviceName: row.service_name || "",
        attributes:
          typeof row.metric_attributes === "object"
            ? row.metric_attributes
            : {},
      }));

      return PaginatedResponseDto.create(data, total, page, pageSize);
    } catch (err) {
      this.logger.error(`queryMetricsTable failed: ${err}`);
      return PaginatedResponseDto.create([], 0, page, pageSize);
    }
  }

  /**
   * Per-metric catalog: one row per metric_name aggregated over the window.
   * Powers the "Available Metrics" datatable (Cardinality + Last columns).
   *
   * cardinality = distinct (service, attribute-set) tuples for the metric
   * lastValue/lastTimestamp = the most recent sample via argMax/max
   */
  async queryMetricsCatalog(
    filter: MetricsTableFilter = {},
  ): Promise<MetricCatalogRow[]> {
    const now = Date.now();
    const startMs = filter.startMs || now - 3600000;
    const endMs = filter.endMs || now;

    // Two parallel WHERE clauses: raw tables filter on `timestamp`, rollups on
    // `five_minutes`. Both share query_params.
    const params: Record<string, string> = {
      startMs: String(Math.floor(startMs)),
      endMs: String(Math.floor(endMs)),
    };
    const rawConds: string[] = [];
    const rollupConds: string[] = [];
    if (filter.organizationId && filter.organizationId !== "") {
      const orgCond = "organization_id = {organizationId:String}";
      rawConds.push(orgCond);
      rollupConds.push(orgCond);
      params.organizationId = filter.organizationId;
    }
    rawConds.push("timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})");
    rawConds.push("timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})");
    rollupConds.push("five_minutes >= fromUnixTimestamp64Milli({startMs:UInt64})");
    rollupConds.push("five_minutes <= fromUnixTimestamp64Milli({endMs:UInt64})");
    // metric_name exists on every metric table + rollup — safe in both clauses.
    if (filter.metricName) {
      const c = "metric_name = {metricName:String}";
      rawConds.push(c);
      rollupConds.push(c);
      params.metricName = filter.metricName;
    }

    // Cap the catalog at the same soft limit the metric-names list uses
    // (TELEMETRYFLOW_SOFT_LIMIT). The names list defines the "Available Metrics"
    // rows and the catalog annotates them, so a smaller cap here (previously a
    // hardcoded 2000) truncated the catalog below the name count (~3.5k active),
    // leaving every name past the cap with blank Cardinality/Last/Trend. The LIMIT
    // only bounds the GROUPed output rows, not the scan, so matching the names cap
    // adds no extra scan cost. uniqExact/argMax/sumMap keep the per-row cost flat.
    const CATALOG_LIMIT = TELEMETRYFLOW_SOFT_LIMIT;

    // Per-metric VALUE trend over the window (avg value per time bucket).
    // NOTE: sample COUNT per bucket is near-constant across metrics (periodic
    // scraping), so a count histogram looks identical for every row. Averaging
    // the actual value per bucket yields a real, per-metric-distinct trend.
    const TREND_BUCKETS = 16;
    const trendBucketWidth = Math.max(
      Math.floor((endMs - startMs) / TREND_BUCKETS),
      1,
    );

    try {
      // Cover ALL metric tables (OTLP `metrics` + every `db_*`/vm/k8s/prometheus
      // table), not just `metrics`. Otherwise non-OTLP metrics render with empty
      // Type/Unit/Cardinality/Last even though their graphs work.
      let tables = await discoverMetricTables(this.clickhouseService, now);
      // service_name lives on OTLP `metrics` (raw + its rollup); scope the filter
      // to tables that carry it (raw column OR a rollup that exposes it) so the
      // union stays valid.
      if (filter.serviceName) {
        tables = tables.filter(
          (t) => t.cols.has("service_name") || rollupFor(t.table)?.hasServiceName,
        );
        const c = "service_name = {serviceName:String}";
        rawConds.push(c);
        rollupConds.push(c);
        params.serviceName = filter.serviceName;
      }
      const union = buildNormalizedMetricUnion(
        tables,
        rawConds.join(" AND "),
        rollupConds.join(" AND "),
      );

      // OTLP `metrics` carries `unit` but `metrics_5m` (rollup source) does not.
      // Unit is static per metric_name, so resolve it from a bounded recent
      // window (15 min) and backfill — window-independent and cheap, avoids a
      // full-window scan of the raw `metrics` table.
      const unitMap = new Map<string, string>();
      const hasMetricsRollup = tables.some(
        (t) => rollupFor(t.table)?.rollup === "metrics_5m",
      );

      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: `
          SELECT
            metric_name,
            argMax(mtype, ts) AS metric_type,
            argMax(unit, ts)  AS unit,
            argMax(val, ts)   AS last_value,
            max(ts)           AS last_ts,
            uniqExact(cardkey) AS cardinality,
            sumMap(
              [toUInt16(least(intDiv(
                toInt64(toUnixTimestamp64Milli(ts)) - toInt64({startMs:UInt64}),
                ${trendBucketWidth}
              ), ${TREND_BUCKETS - 1}))],
              [toFloat64(val)]
            ) AS trend_sum,
            sumMap(
              [toUInt16(least(intDiv(
                toInt64(toUnixTimestamp64Milli(ts)) - toInt64({startMs:UInt64}),
                ${trendBucketWidth}
              ), ${TREND_BUCKETS - 1}))],
              [toUInt32(1)]
            ) AS trend_cnt
          FROM (
            ${union}
          )
          GROUP BY metric_name
          ORDER BY metric_name ASC
          LIMIT ${CATALOG_LIMIT}
        `,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });

      const rows = (await result.json()) as any[];

      // Backfill OTLP units (static per metric_name) from a bounded recent window.
      if (hasMetricsRollup) {
        try {
          const unitConds: string[] = [
            "timestamp >= now64(3) - INTERVAL 15 MINUTE",
            "unit != ''",
          ];
          if (params.organizationId)
            unitConds.push("organization_id = {organizationId:String}");
          if (params.serviceName)
            unitConds.push("service_name = {serviceName:String}");
          if (params.metricName)
            unitConds.push("metric_name = {metricName:String}");
          const unitRes = await client.query({
            query: `SELECT metric_name, argMax(unit, timestamp) AS unit
                    FROM ${this.q("metrics")}
                    WHERE ${unitConds.join(" AND ")}
                    GROUP BY metric_name`,
            query_params: params,
            format: "JSONEachRow",
            clickhouse_settings: this.chSettings,
          });
          for (const u of (await unitRes.json()) as any[]) {
            if (u.unit) unitMap.set(u.metric_name, u.unit);
          }
        } catch (unitErr) {
          this.logger.warn(`metrics unit backfill failed: ${unitErr}`);
        }
      }

      return rows.map((row) => {
        // Convert sparse sumMaps ([bucketIdx[], sum[]]) + ([bucketIdx[], cnt[]])
        // → dense fixed array of avg value per bucket (sum / count).
        const histogram = new Array(TREND_BUCKETS).fill(0);
        const sums = new Array(TREND_BUCKETS).fill(0);
        const counts = new Array(TREND_BUCKETS).fill(0);
        const applyMap = (tm: any, into: number[]) => {
          if (Array.isArray(tm) && tm.length === 2) {
            const keys = tm[0] || [];
            const vals = tm[1] || [];
            for (let i = 0; i < keys.length; i++) {
              const idx = Number(keys[i]);
              if (idx >= 0 && idx < TREND_BUCKETS) into[idx] = Number(vals[i]) || 0;
            }
          }
        };
        applyMap(row.trend_sum, sums);
        applyMap(row.trend_cnt, counts);
        for (let i = 0; i < TREND_BUCKETS; i++) {
          histogram[i] = counts[i] > 0 ? sums[i] / counts[i] : 0;
        }
        return {
          metricName: row.metric_name || "",
          metricType: normalizeMetricType(row.metric_type),
          unit: row.unit || unitMap.get(row.metric_name) || "",
          cardinality: Number(row.cardinality) || 0,
          lastValue: Number(row.last_value) || 0,
          lastTimestamp: String(row.last_ts ?? ""),
          histogram,
        };
      });
    } catch (err) {
      this.logger.error(`queryMetricsCatalog failed: ${err}`);
      return [];
    }
  }

  /**
   * Paginated logs table query.
   */
  async queryLogsTable(
    filter: LogsTableFilter = {},
  ): Promise<PaginatedResponseDto<LogTableRow>> {
    const page = filter.page || 1;
    const pageSize = Math.min(filter.pageSize || 20, 100);
    const offset = (page - 1) * pageSize;
    const now = Date.now();
    const startMs = filter.startMs || now - 3600000;
    const endMs = filter.endMs || now;

    const { conditions, params } = this.buildBaseConditions(
      filter.organizationId,
      startMs,
      endMs,
    );

    if (filter.query) {
      conditions.push("body ILIKE {searchQuery:String}");
      params.searchQuery = `%${filter.query}%`;
    }
    if (filter.traceId) {
      conditions.push("trace_id = {traceId:String}");
      params.traceId = filter.traceId;
    }
    if (filter.severityLevels && filter.severityLevels.length > 0) {
      const placeholders = filter.severityLevels
        .map((_, i) => `{sev_${i}:String}`)
        .join(", ");
      conditions.push(`severity_text IN (${placeholders})`);
      filter.severityLevels.forEach((level, i) => {
        params[`sev_${i}`] = level;
      });
    }
    if (filter.services && filter.services.length > 0) {
      const placeholders = filter.services
        .map((_, i) => `{svc_${i}:String}`)
        .join(", ");
      conditions.push(`service_name IN (${placeholders})`);
      filter.services.forEach((svc, i) => {
        params[`svc_${i}`] = svc;
      });
    }

    // Resource attribute filters (from TFQL: resource.k8s.cluster.id, resource.k8s.node.name, etc.)
    if (filter.resourceFilters) {
      let rfIdx = 0;
      for (const [key, value] of Object.entries(filter.resourceFilters)) {
        if (value) {
          const paramName = `rf_${rfIdx++}`;
          // The key is caller-controlled (TFQL), so bind it like the value.
          conditions.push(
            `resource_attributes[{${paramName}_key:String}] = {${paramName}:String}`,
          );
          params[`${paramName}_key`] = key;
          params[paramName] = value;
        }
      }
    }

    const whereClause = conditions.join(" AND ");
    const orderBy = this.buildOrderBy(
      filter.sortBy || "timestamp",
      filter.sortOrder || "desc",
      ["timestamp", "severity_text", "severity_number", "service_name", "body"],
    );

    params.limit = String(pageSize);
    params.offset = String(offset);

    try {
      const client = this.clickhouseService.getClient();

      // Count via MV for efficiency; data from raw table for row-level detail
      // Note: body search / traceId filter need raw table — count will be approximate from MV
      const logStep = recommendedStep(startMs, endMs);
      const logCountRollup = resolveRollupTable("logs", logStep);
      const [lcFrom, lcTo] = buildTimeConditions(logCountRollup);
      const lcOrgCond = filter.organizationId && filter.organizationId !== ""
        ? "AND organization_id = {organizationId:String}" : "";
      const needsRawCount = !!filter.query || !!filter.traceId;
      const logCountExpr = logCountRollup.isMaterializedView && !needsRawCount ? "sum(count)" : "count()";
      const logCountTable = this.q(logCountRollup.isMaterializedView && !needsRawCount ? logCountRollup.table : "logs");
      const logCountTime = logCountRollup.isMaterializedView && !needsRawCount
        ? `${lcFrom} AND ${lcTo}` : "timestamp >= fromUnixTimestamp64Milli({startMs:UInt64}) AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})";
      // Build severity filter for MV (MV has severity_text column)
      let logCountSevCond = "";
      if (!needsRawCount && filter.severityLevels && filter.severityLevels.length > 0) {
        const placeholders = filter.severityLevels.map((_, i) => `{sev_${i}:String}`).join(", ");
        logCountSevCond = `AND severity_text IN (${placeholders})`;
      }
      let logCountSvcCond = "";
      if (!needsRawCount && filter.services && filter.services.length > 0) {
        const placeholders = filter.services.map((_, i) => `{svc_${i}:String}`).join(", ");
        logCountSvcCond = `AND service_name IN (${placeholders})`;
      }
      const logCountSql = needsRawCount
        ? `SELECT count() as total FROM ${this.q("logs")} WHERE ${whereClause}`
        : `SELECT ${logCountExpr} as total FROM ${logCountTable} WHERE ${logCountTime} ${lcOrgCond} ${logCountSevCond} ${logCountSvcCond}`;

      const [countResult, dataResult] = await Promise.all([
        client.query({
          query: logCountSql,
          query_params: params,
          format: "JSONEachRow",
          clickhouse_settings: this.chSettings,
        }),
        client.query({
          query: `
            SELECT
              timestamp,
              observed_timestamp,
              trace_id,
              span_id,
              severity_text,
              severity_number,
              service_name,
              body,
              resource_attributes,
              log_attributes
            FROM ${this.q("logs")}
            WHERE ${whereClause}
            ORDER BY ${orderBy}
            LIMIT {limit:UInt32} OFFSET {offset:UInt32}
          `,
          query_params: params,
          format: "JSONEachRow",
          clickhouse_settings: this.chSettings,
        }),
      ]);

      const countRows = (await countResult.json()) as any[];
      const total = Number(countRows[0]?.total) || 0;

      const rawRows = (await dataResult.json()) as any[];
      const data: LogTableRow[] = rawRows.map((row, idx) => {
        const ts = this.toUnixMs(row.timestamp);
        return {
          id:
            row.trace_id && row.span_id
              ? `${row.trace_id}-${row.span_id}-${ts}`
              : `log-${ts}-${offset + idx}`,
          timestamp: String(row.timestamp),
          severityText: (row.severity_text || "info").toLowerCase(),
          severityNumber: Number(row.severity_number) || 9,
          serviceName: row.service_name || "",
          body: row.body || "",
          traceId: row.trace_id || undefined,
          spanId: row.span_id || undefined,
          attributes:
            typeof row.log_attributes === "object" ? row.log_attributes : {},
          resource:
            typeof row.resource_attributes === "object"
              ? row.resource_attributes
              : {},
        };
      });

      return PaginatedResponseDto.create(data, total, page, pageSize);
    } catch (err) {
      this.logger.error(`queryLogsTable failed: ${err}`);
      return PaginatedResponseDto.create([], 0, page, pageSize);
    }
  }

  /**
   * Paginated traces table query.
   */
  async queryTracesTable(
    filter: TracesTableFilter = {},
  ): Promise<PaginatedResponseDto<TraceTableRow>> {
    const page = filter.page || 1;
    const pageSize = Math.min(filter.pageSize || 20, 100);
    const offset = (page - 1) * pageSize;
    const now = Date.now();
    const startMs = filter.startMs || now - 3600000;
    const endMs = filter.endMs || now;

    const { conditions, params } = this.buildBaseConditions(
      filter.organizationId,
      startMs,
      endMs,
    );

    if (filter.serviceName) {
      conditions.push("service_name = {serviceName:String}");
      params.serviceName = filter.serviceName;
    }
    if (filter.spanName) {
      conditions.push("span_name = {spanName:String}");
      params.spanName = filter.spanName;
    }
    if (filter.statusCode) {
      conditions.push("status_code = {statusCode:String}");
      params.statusCode = filter.statusCode;
    }
    if (filter.minDurationMs) {
      conditions.push("duration_ns >= {minDurationNs:UInt64}");
      params.minDurationNs = String(filter.minDurationMs * 1_000_000);
    }
    if (filter.maxDurationMs) {
      conditions.push("duration_ns <= {maxDurationNs:UInt64}");
      params.maxDurationNs = String(filter.maxDurationMs * 1_000_000);
    }

    const whereClause = conditions.join(" AND ");
    const orderBy = this.buildOrderBy(
      filter.sortBy || "timestamp",
      filter.sortOrder || "desc",
      ["timestamp", "service_name", "span_name", "duration_ns", "status_code"],
    );

    params.limit = String(pageSize);
    params.offset = String(offset);

    try {
      const client = this.clickhouseService.getClient();

      // Count via MV for efficiency; data from raw table for row-level detail
      // Duration filters (minDurationMs/maxDurationMs) need raw table for count
      const trStep = recommendedStep(startMs, endMs);
      const trCountRollup = resolveRollupTable("traces", trStep);
      const [tcFrom, tcTo] = buildTimeConditions(trCountRollup);
      const tcOrgCond = filter.organizationId && filter.organizationId !== ""
        ? "AND organization_id = {organizationId:String}" : "";
      const needsRawTrCount = !!filter.minDurationMs || !!filter.maxDurationMs;
      const trCountExpr = trCountRollup.isMaterializedView && !needsRawTrCount
        ? (trCountRollup.engineType === "summing" ? "sum(count)" : "countMerge(count)")
        : "count()";
      const trCountTable = this.q(trCountRollup.isMaterializedView && !needsRawTrCount
        ? trCountRollup.table : "traces");
      const trCountTime = trCountRollup.isMaterializedView && !needsRawTrCount
        ? `${tcFrom} AND ${tcTo}` : "timestamp >= fromUnixTimestamp64Milli({startMs:UInt64}) AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})";
      let trCountExtra = "";
      if (!needsRawTrCount) {
        if (filter.serviceName) trCountExtra += " AND service_name = {serviceName:String}";
        if (filter.spanName) trCountExtra += " AND span_name = {spanName:String}";
        if (filter.statusCode) trCountExtra += " AND status_code = {statusCode:String}";
      }
      const trCountSql = needsRawTrCount
        ? `SELECT count() as total FROM ${this.q("traces")} WHERE ${whereClause}`
        : `SELECT ${trCountExpr} as total FROM ${trCountTable} WHERE ${trCountTime} ${tcOrgCond} ${trCountExtra}`;

      const [countResult, dataResult] = await Promise.all([
        client.query({
          query: trCountSql,
          query_params: params,
          format: "JSONEachRow",
          clickhouse_settings: this.chSettings,
        }),
        client.query({
          query: `
            SELECT
              trace_id,
              span_id,
              timestamp,
              service_name,
              span_name,
              duration_ns,
              status_code,
              span_kind,
              span_attributes
            FROM ${this.q("traces")}
            WHERE ${whereClause}
            ORDER BY ${orderBy}
            LIMIT {limit:UInt32} OFFSET {offset:UInt32}
          `,
          query_params: params,
          format: "JSONEachRow",
          clickhouse_settings: this.chSettings,
        }),
      ]);

      const countRows = (await countResult.json()) as any[];
      const total = Number(countRows[0]?.total) || 0;

      const rawRows = (await dataResult.json()) as any[];
      const data: TraceTableRow[] = rawRows.map((row) => ({
        traceId: row.trace_id || "",
        spanId: row.span_id || "",
        timestamp: String(row.timestamp),
        serviceName: row.service_name || "",
        spanName: row.span_name || "",
        durationMs: Math.round((Number(row.duration_ns) || 0) / 1_000_000),
        statusCode: row.status_code || "UNSET",
        spanKind: this.mapSpanKind(row.span_kind),
        attributes:
          typeof row.span_attributes === "object" ? row.span_attributes : {},
      }));

      return PaginatedResponseDto.create(data, total, page, pageSize);
    } catch (err) {
      this.logger.error(`queryTracesTable failed: ${err}`);
      return PaginatedResponseDto.create([], 0, page, pageSize);
    }
  }

  /**
   * Generic paginated query — routes to the appropriate signal handler.
   */
  async queryTable(
    signal: TableSignalType,
    filter: MetricsTableFilter | LogsTableFilter | TracesTableFilter = {},
  ): Promise<
    PaginatedResponseDto<MetricTableRow | LogTableRow | TraceTableRow>
  > {
    switch (signal) {
      case "metrics":
        return this.queryMetricsTable(filter as MetricsTableFilter);
      case "logs":
        return this.queryLogsTable(filter as LogsTableFilter);
      case "traces":
        return this.queryTracesTable(filter as TracesTableFilter);
      default:
        return PaginatedResponseDto.create([], 0, 1, 20);
    }
  }

  // ─── Private Helpers ────────────────────────────────────────────────

  private buildBaseConditions(
    organizationId: string | undefined,
    startMs: number,
    endMs: number,
  ): { conditions: string[]; params: Record<string, string> } {
    const conditions: string[] = [];
    const params: Record<string, string> = {
      startMs: String(Math.floor(startMs)),
      endMs: String(Math.floor(endMs)),
    };

    if (organizationId && organizationId !== "") {
      conditions.push("organization_id = {organizationId:String}");
      params.organizationId = organizationId;
    }

    conditions.push("timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})");
    conditions.push("timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})");

    return { conditions, params };
  }

  private buildOrderBy(
    sortBy: string,
    sortOrder: "asc" | "desc",
    allowedColumns: string[],
  ): string {
    const col = allowedColumns.includes(sortBy) ? sortBy : "timestamp";
    const order = sortOrder === "asc" ? "ASC" : "DESC";
    return `${col} ${order}`;
  }

  private mapMetricType(type: number | string): string {
    const map: Record<number, string> = {
      1: "gauge",
      2: "counter",
      3: "histogram",
      4: "summary",
    };
    return map[Number(type)] || "gauge";
  }

  private mapSpanKind(kind: number | string): string {
    const map: Record<number, string> = {
      0: "UNSPECIFIED",
      1: "INTERNAL",
      2: "SERVER",
      3: "CLIENT",
      4: "PRODUCER",
      5: "CONSUMER",
    };
    return map[Number(kind)] || "UNSPECIFIED";
  }

  private toUnixMs(value: unknown): number {
    if (!value) return Date.now();
    if (typeof value === "string") return new Date(value).getTime();
    if (typeof value === "number") return value < 1e12 ? value * 1000 : value;
    return Date.now();
  }
}
