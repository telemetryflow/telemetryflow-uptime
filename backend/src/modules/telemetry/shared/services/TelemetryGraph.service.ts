import { Injectable, Logger } from "@nestjs/common";
import { createHash } from "crypto";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { CacheService } from "@/shared/cache/cache.service";
import { validateStepParam } from "@/shared/validation/QueryParams.validator";
import {
  resolveRollupTable,
  buildTimeBucket,
  buildTimeConditions,
  mapMVAggregation,
  recommendedStep,
  type RollupResolution,
} from "@/shared/clickhouse/resolve-rollup-table";
import {
  DB_TABLE_SCHEMA,
  resolveMetricBaseTable,
  isDbMetricsTable,
} from "../db-metric-schema";
import { parseClickHouseUtcMs } from "../utils/clickhouse-time";

/**
 * Reusable telemetry graph service.
 * Provides time-bucketed aggregation queries for metrics, logs, and traces
 * that return data ready for chart/graph rendering (ChartSeries format).
 *
 * Automatically routes queries to materialized views when possible,
 * falling back to raw base tables for queries requiring row-level data.
 */

export type GraphSignalType = "metrics" | "logs" | "traces" | "exemplars";

export type AggregationType =
  | "avg"
  | "sum"
  | "min"
  | "max"
  | "count"
  | "rate"
  | "error_rate"
  | "p50"
  | "p75"
  | "p90"
  | "p95"
  | "p99";

export interface GraphSeriesPoint {
  ts: number;
  value: number;
}

export interface GraphSeries {
  name: string;
  data: Array<[number, number]>;
}

export interface GraphSeriesResult {
  series: GraphSeries[];
  /** Single aggregate value for stat/gauge widgets */
  value: number | null;
}

export interface BaseGraphFilter {
  organizationId?: string;
  startMs?: number;
  endMs?: number;
  /** Bucket interval in seconds (auto-calculated if omitted) */
  stepSeconds?: number;
  /** Group by field (e.g., "service_name", "severity_text") */
  groupBy?: string;
  /** Aggregation function */
  aggregation?: AggregationType;
  /** IANA timezone for time bucketing (e.g., "Asia/Jakarta"). Defaults to UTC. */
  timezone?: string;
}

export interface MetricsGraphFilter extends BaseGraphFilter {
  metricName?: string;
  metricNames?: string[];
  serviceName?: string;
  instanceId?: string;
  labels?: Record<string, string>;
}

export interface LogsGraphFilter extends BaseGraphFilter {
  query?: string;
  severityLevels?: string[];
  services?: string[];
  traceId?: string;
}

export interface TracesGraphFilter extends BaseGraphFilter {
  serviceName?: string;
  spanName?: string;
  statusCode?: string;
  minDurationMs?: number;
  maxDurationMs?: number;
}

export interface ExemplarsGraphFilter extends BaseGraphFilter {
  metricName?: string;
  metricNames?: string[];
  serviceName?: string;
}

/** Canonical UUID shape — guards {param:UUID} casts from non-UUID instance ids */
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class TelemetryGraphService {
  private readonly logger = new Logger(TelemetryGraphService.name);

  /** ClickHouse query guard — hard kill after 60s (graph queries can be heavier) */
  private readonly chSettings = {
    max_execution_time: 60,
    timeout_overflow_mode: "throw" as const,
  };

  constructor(
    private readonly clickhouseService: ClickHouseService,
    private readonly cacheService: CacheService,
  ) {}

  /**
   * Metrics time-series: average metric value over time, grouped by metric_name or label.
   *
   * Uses materialized views when no label filters are present.
   * Falls back to raw table when label-level filtering is needed.
   */
  private buildDbAggregation(
    aggType: string,
    rollup: RollupResolution,
    valueCol: string,
  ): string {
    if (rollup.isMaterializedView) {
      // DB MV tables not yet in MV_REGISTRY, so this shouldn't be hit
      return `avg(${valueCol})`;
    }
    switch (aggType) {
      case "avg":
        return `avg(${valueCol})`;
      case "sum":
        return `sum(${valueCol})`;
      case "min":
        return `min(${valueCol})`;
      case "max":
        return `max(${valueCol})`;
      case "count":
      case "rate":
        return `count()`;
      default:
        return `avg(${valueCol})`;
    }
  }

  async queryMetricsSeries(
    filter: MetricsGraphFilter = {},
  ): Promise<GraphSeriesResult> {
    const { startMs, endMs, step, params, orgFilter } =
      this.resolveTimeAndOrg(filter);

    // Route to correct base table based on metric prefix
    const baseTable = resolveMetricBaseTable(filter.metricName, filter.metricNames);
    const isK8sTable = baseTable === "kubernetes_metrics";
    const isDbTable = isDbMetricsTable(baseTable);
    const dbSchema = isDbTable
      ? DB_TABLE_SCHEMA[baseTable]
      : null;

    // Label filters require raw table (not in MVs)
    const hasLabels = filter.labels && Object.keys(filter.labels).length > 0;
    const rollup = hasLabels
      ? this.rawResolution(baseTable)
      : resolveRollupTable(baseTable, step);

    // Override time column for DB tables with non-standard time columns
    if (dbSchema && !rollup.isMaterializedView) {
      (rollup as any).timestampCol = dbSchema.timeCol;
    }

    const timeBucket = buildTimeBucket(rollup, step, "ts", filter.timezone);
    const [timeFrom, timeTo] = buildTimeConditions(rollup);

    const conditions = [timeFrom, timeTo];
    if (orgFilter) conditions.push(this.adaptOrgFilter(orgFilter, rollup));

    const mnCol = dbSchema?.metricNameCol ?? "metric_name";
    if (filter.metricName) {
      conditions.push(`${mnCol} = {metricName:String}`);
      params.metricName = filter.metricName;
    }
    if (filter.metricNames && filter.metricNames.length > 0) {
      const placeholders = filter.metricNames
        .map((_, i) => `{mn_${i}:String}`)
        .join(", ");
      conditions.push(`${mnCol} IN (${placeholders})`);
      filter.metricNames.forEach((n, i) => {
        params[`mn_${i}`] = n;
      });
    }

    // service_name only exists in generic metrics table (not k8s, not DB)
    if (!isK8sTable && !isDbTable && filter.serviceName) {
      conditions.push("service_name = {serviceName:String}");
      params.serviceName = filter.serviceName;
    }

    // DB tables: filter by instance column with correct type.
    // Skip the filter when the id cannot cast to the column type (a non-UUID
    // id against a UUID column would make ClickHouse throw → empty graph).
    let instanceCond: string | null = null;
    if (isDbTable && filter.instanceId && dbSchema) {
      const idType = dbSchema.instanceType;
      if (idType !== "UUID" || UUID_RE.test(filter.instanceId)) {
        instanceCond = `${dbSchema.instanceCol} = {instanceId:${idType}}`;
        conditions.push(instanceCond);
        params.instanceId = filter.instanceId;
      }
    }

    // Label filters — use per-table label column
    if (filter.labels) {
      const labelCol = dbSchema
        ? dbSchema.labelCol
        : isK8sTable
          ? "labels"
          : "metric_attributes";
      if (labelCol) {
        let idx = 0;
        for (const [key, val] of Object.entries(filter.labels)) {
          params[`lk_${idx}`] = key;
          params[`lv_${idx}`] = val;
          conditions.push(
            `${labelCol}[{lk_${idx}:String}] = {lv_${idx}:String}`,
          );
          idx++;
        }
      }
    }

    const whereClause = conditions.join(" AND ");

    // Aggregation: DB tables use different value column names
    const aggExpr = isDbTable && dbSchema
      ? this.buildDbAggregation(filter.aggregation || "avg", rollup, dbSchema.valueCol)
      : mapMVAggregation(
          filter.aggregation || "avg",
          rollup,
          "metrics" as GraphSignalType,
        );
    // K8S table uses resource_name + namespace; DB tables use metricNameCol + instance_id + dbname
    const defaultGroupBy = mnCol;
    const groupByCol = isK8sTable
      ? this.resolveGroupBy(filter.groupBy, defaultGroupBy, [
          "metric_name",
          "resource_name",
          "namespace",
          "resource_type",
        ])
      : isDbTable
        ? this.resolveGroupBy(filter.groupBy, defaultGroupBy, [
            mnCol,
            dbSchema?.instanceCol ?? "instance_id",
            "dbname",
          ])
        : this.resolveGroupBy(filter.groupBy, defaultGroupBy, [
            "metric_name",
            "service_name",
          ]);

    const sql = `
      SELECT
        ${timeBucket},
        ${groupByCol} as series_name,
        ${aggExpr} as agg_value
      FROM ${rollup.table}
      WHERE ${whereClause}
      GROUP BY ts, series_name
      ORDER BY ts ASC
    `;

    const result = await this.executeSeriesQuery(sql, params, startMs, endMs);

    // Fallback: DB-monitoring tables store agent-generated instance ids that
    // can diverge from the platform's database_instances.id (or the DB table
    // never had rows for the platform id, and a plain UUID mismatch was
    // filtered above). If the instance-scoped query matched nothing, re-run
    // org-scoped (real data, same rows the Metrics Explorer reads) so the
    // dashboard graph stays consistent with the Explorer.
    if (isDbTable && instanceCond !== null && result.series.length === 0) {
      this.logger.debug(
        `No ${rollup.table} rows for instance ${filter.instanceId}; falling back to org-scoped query`,
      );
      const fbConditions = conditions.filter((c) => c !== instanceCond);
      const fbSql = `
        SELECT
          ${timeBucket},
          ${groupByCol} as series_name,
          ${aggExpr} as agg_value
        FROM ${rollup.table}
        WHERE ${fbConditions.join(" AND ")}
        GROUP BY ts, series_name
        ORDER BY ts ASC
      `;
      return this.executeSeriesQuery(fbSql, params, startMs, endMs);
    }

    // Fallback: if k8s.* query returned empty from kubernetes_metrics,
    // try generic metrics table (OTLP-ingested k8s.* may be there)
    if (isK8sTable && result.series.length === 0 && filter.metricName) {
      this.logger.debug(
        `No data in kubernetes_metrics for ${filter.metricName}, falling back to metrics table`,
      );
      const fbRollup = hasLabels
        ? this.rawResolution("metrics")
        : resolveRollupTable("metrics", step);
      const fbBucket = buildTimeBucket(fbRollup, step, "ts", filter.timezone);
      const [fbFrom, fbTo] = buildTimeConditions(fbRollup);
      const fbConds = [fbFrom, fbTo];
      if (orgFilter) fbConds.push(this.adaptOrgFilter(orgFilter, fbRollup));
      fbConds.push("metric_name = {metricName:String}");
      const fbAgg = mapMVAggregation(filter.aggregation || "avg", fbRollup, "metrics" as GraphSignalType);
      const fbGroup = this.resolveGroupBy(filter.groupBy, "metric_name", ["metric_name", "service_name"]);
      const fbSql = `
        SELECT ${fbBucket}, ${fbGroup} as series_name, ${fbAgg} as agg_value
        FROM ${fbRollup.table} WHERE ${fbConds.join(" AND ")}
        GROUP BY ts, series_name ORDER BY ts ASC
      `;
      return this.executeSeriesQuery(fbSql, params, startMs, endMs);
    }

    return result;
  }

  /**
   * Metrics value percentiles — returns p50, p75, p90, p95, p99, avg as separate series.
   *
   * Uses materialized views with quantileMerge / avgMerge.
   * Falls back to raw table only when label-level filtering is needed.
   */
  async queryMetricsPercentiles(
    filter: MetricsGraphFilter = {},
  ): Promise<GraphSeriesResult> {
    const { startMs, endMs, step, params, orgFilter } =
      this.resolveTimeAndOrg(filter);

    // Route to correct base table based on metric prefix
    const baseTable = resolveMetricBaseTable(filter.metricName, filter.metricNames);
    const isDbTable = isDbMetricsTable(baseTable);
    const dbSchema = isDbTable
      ? DB_TABLE_SCHEMA[baseTable]
      : null;

    // Label filters require raw table (not in MVs)
    const hasLabels = filter.labels && Object.keys(filter.labels).length > 0;
    const rollup = hasLabels
      ? this.rawResolution(baseTable)
      : resolveRollupTable(baseTable, step);

    // MV without percentile columns (e.g. metrics_1m, metrics_1h) cannot
    // answer quantile queries — fall back to the raw table so quantile()(value)
    // works against the original rows. Only applies to standard metrics tables
    // (DB-monitoring tables have their own value columns and don't use MVs here).
    if (!isDbTable && rollup.isMaterializedView && !rollup.hasPercentiles) {
      rollup.table = baseTable;
      rollup.timestampCol = "timestamp";
      rollup.isMaterializedView = false;
      rollup.engineType = "raw";
      rollup.intervalSeconds = 0;
    }

    if (dbSchema && !rollup.isMaterializedView) {
      (rollup as any).timestampCol = dbSchema.timeCol;
    }

    const timeBucket = buildTimeBucket(rollup, step, "ts", filter.timezone);
    const [timeFrom, timeTo] = buildTimeConditions(rollup);

    const conditions = [timeFrom, timeTo];
    if (orgFilter) conditions.push(this.adaptOrgFilter(orgFilter, rollup));

    const mnCol = dbSchema?.metricNameCol ?? "metric_name";
    if (filter.metricName) {
      conditions.push(`${mnCol} = {metricName:String}`);
      params.metricName = filter.metricName;
    }
    if (filter.metricNames && filter.metricNames.length > 0) {
      const placeholders = filter.metricNames
        .map((_, i) => `{mn_${i}:String}`)
        .join(", ");
      conditions.push(`${mnCol} IN (${placeholders})`);
      filter.metricNames.forEach((n, i) => {
        params[`mn_${i}`] = n;
      });
    }
    if (!isDbTable && filter.serviceName) {
      conditions.push("service_name = {serviceName:String}");
      params.serviceName = filter.serviceName;
    }

    // DB tables: filter by instance column with correct type.
    // Same UUID-cast guard as queryMetricsSeries — an id that cannot cast
    // would make ClickHouse throw and blank the graph.
    let instanceCond: string | null = null;
    if (isDbTable && filter.instanceId && dbSchema) {
      const idType = dbSchema.instanceType;
      if (idType !== "UUID" || UUID_RE.test(filter.instanceId)) {
        instanceCond = `${dbSchema.instanceCol} = {instanceId:${idType}}`;
        conditions.push(instanceCond);
        params.instanceId = filter.instanceId;
      }
    }

    // Label filters — use per-table label column
    if (filter.labels) {
      const labelCol = dbSchema ? dbSchema.labelCol : "metric_attributes";
      if (labelCol) {
        let idx = 0;
        for (const [key, val] of Object.entries(filter.labels)) {
          params[`lk_${idx}`] = key;
          params[`lv_${idx}`] = val;
          conditions.push(
            `${labelCol}[{lk_${idx}:String}] = {lv_${idx}:String}`,
          );
          idx++;
        }
      }
    }

    const whereClause = conditions.join(" AND ");

    // Build percentile expressions — DB tables use different value column
    const vc = dbSchema?.valueCol ?? "value";
    const p50Expr = rollup.hasPercentiles ? "quantileMerge(0.5)(p50_value)" : `quantile(0.5)(${vc})`;
    const p75Expr = rollup.hasPercentiles ? "quantileMerge(0.75)(p75_value)" : `quantile(0.75)(${vc})`;
    const p90Expr = rollup.hasPercentiles ? "quantileMerge(0.9)(p90_value)" : `quantile(0.9)(${vc})`;
    const p95Expr = rollup.hasPercentiles ? "quantileMerge(0.95)(p95_value)" : `quantile(0.95)(${vc})`;
    const p99Expr = rollup.hasPercentiles ? "quantileMerge(0.99)(p99_value)" : `quantile(0.99)(${vc})`;
    const avgExpr = rollup.isMaterializedView ? "avgMerge(avg_value)" : `avg(${vc})`;

    const sql = `
      SELECT
        ${timeBucket},
        ${p50Expr} as p50,
        ${p75Expr} as p75,
        ${p90Expr} as p90,
        ${p95Expr} as p95,
        ${p99Expr} as p99,
        ${avgExpr} as avg_val
      FROM ${rollup.table}
      WHERE ${whereClause}
      GROUP BY ts
      ORDER BY ts ASC
    `;

    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });
      let rows = (await result.json()) as any[];

      // Fallback: instance id not present in the DB-monitoring table
      // (agent-generated ids diverge from database_instances.id) —
      // re-run org-scoped so the graph matches the Metrics Explorer.
      if (rows.length === 0 && isDbTable && instanceCond !== null) {
        const fbConditions = conditions.filter((c) => c !== instanceCond);
        const fbSql = sql.replace(
          whereClause,
          fbConditions.join(" AND "),
        );
        const fbResult = await client.query({
          query: fbSql,
          query_params: params,
          format: "JSONEachRow",
          clickhouse_settings: this.chSettings,
        });
        rows = (await fbResult.json()) as any[];
      }

      const p50Series: Array<[number, number]> = [];
      const p75Series: Array<[number, number]> = [];
      const p90Series: Array<[number, number]> = [];
      const p95Series: Array<[number, number]> = [];
      const p99Series: Array<[number, number]> = [];
      const avgSeries: Array<[number, number]> = [];

      for (const row of rows) {
        const ts = parseClickHouseUtcMs(row.ts);
        p50Series.push([ts, Math.round(Number(row.p50) * 100) / 100]);
        p75Series.push([ts, Math.round(Number(row.p75) * 100) / 100]);
        p90Series.push([ts, Math.round(Number(row.p90) * 100) / 100]);
        p95Series.push([ts, Math.round(Number(row.p95) * 100) / 100]);
        p99Series.push([ts, Math.round(Number(row.p99) * 100) / 100]);
        avgSeries.push([ts, Math.round(Number(row.avg_val) * 100) / 100]);
      }

      const series: GraphSeries[] = [
        { name: "P50", data: p50Series },
        { name: "P75", data: p75Series },
        { name: "P90", data: p90Series },
        { name: "P95", data: p95Series },
        { name: "P99", data: p99Series },
        { name: "AVG", data: avgSeries },
      ];

      const lastAvg =
        avgSeries.length > 0 ? avgSeries[avgSeries.length - 1][1] : null;

      return { series, value: lastAvg };
    } catch (err) {
      this.logger.error(`queryMetricsPercentiles failed: ${err}`);
      return { series: [], value: null };
    }
  }

  /**
   * Logs time-series: volume over time, grouped by severity or service.
   *
   * Uses materialized views for simple count queries.
   * Falls back to raw table when body search or trace_id filter is active.
   */
  async queryLogsSeries(
    filter: LogsGraphFilter = {},
  ): Promise<GraphSeriesResult> {
    const { startMs, endMs, step, params, orgFilter } =
      this.resolveTimeAndOrg(filter);

    // Body search and trace_id require raw table (not in MVs)
    const needsRaw = !!filter.query || !!filter.traceId;
    const rollup = needsRaw
      ? this.rawResolution("logs")
      : resolveRollupTable("logs", step);

    const timeBucket = buildTimeBucket(rollup, step, "ts", filter.timezone);
    const [timeFrom, timeTo] = buildTimeConditions(rollup);

    const conditions = [timeFrom, timeTo];
    if (orgFilter) conditions.push(this.adaptOrgFilter(orgFilter, rollup));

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

    const whereClause = conditions.join(" AND ");
    const aggExpr = mapMVAggregation("count", rollup, "logs");
    const groupByCol = this.resolveGroupBy(filter.groupBy, "severity_text", [
      "severity_text",
      "service_name",
    ]);

    const sql = `
      SELECT
        ${timeBucket},
        ${groupByCol} as series_name,
        ${aggExpr} as agg_value
      FROM ${rollup.table}
      WHERE ${whereClause}
      GROUP BY ts, series_name
      ORDER BY ts ASC
    `;

    return this.executeSeriesQuery(sql, params, startMs, endMs);
  }

  /**
   * Traces time-series: throughput or latency over time, grouped by service or status.
   *
   * Uses materialized views for count/avg/p50/p95/p99 queries
   * without duration range filters.
   * Falls back to raw table for p75/p90 or when duration filters are active.
   */
  async queryTracesSeries(
    filter: TracesGraphFilter = {},
  ): Promise<GraphSeriesResult> {
    const { startMs, endMs, step, params, orgFilter } =
      this.resolveTimeAndOrg(filter);

    const aggType = filter.aggregation || "count";
    const isErrorRate = aggType === "error_rate";

    // Duration filters and p75/p90 require raw table (not in MVs)
    const needsRaw =
      !!filter.minDurationMs ||
      !!filter.maxDurationMs ||
      aggType === "p75" ||
      aggType === "p90";
    const rollup = needsRaw
      ? this.rawResolution("traces")
      : resolveRollupTable("traces", step);

    const timeBucket = buildTimeBucket(rollup, step, "ts", filter.timezone);
    const [timeFrom, timeTo] = buildTimeConditions(rollup);

    const conditions = [timeFrom, timeTo];
    if (orgFilter) conditions.push(this.adaptOrgFilter(orgFilter, rollup));

    if (filter.serviceName) {
      conditions.push("service_name = {serviceName:String}");
      params.serviceName = filter.serviceName;
    }
    if (filter.spanName) {
      conditions.push("span_name = {spanName:String}");
      params.spanName = filter.spanName;
    }
    // Skip statusCode filter for error_rate — we need all statuses to compute the ratio
    if (filter.statusCode && !isErrorRate) {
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
    const groupByCol = this.resolveGroupBy(filter.groupBy, "service_name", [
      "service_name",
      "status_code",
      "span_name",
    ]);

    // error_rate: compute countIf(ERROR) / count(*) * 100 per bucket
    if (isErrorRate) {
      let errorCountExpr: string;
      let totalCountExpr: string;

      if (!rollup.isMaterializedView) {
        errorCountExpr = "countIf(status_code = 'ERROR')";
        totalCountExpr = "count()";
      } else if (rollup.engineType === "summing") {
        errorCountExpr = "sumIf(count, status_code = 'ERROR')";
        totalCountExpr = "sum(count)";
      } else {
        // AggregatingMergeTree — use -If combinator, no nesting
        errorCountExpr = "countMergeIf(count, status_code = 'ERROR')";
        totalCountExpr = "countMerge(count)";
      }

      const sql = `
        SELECT
          ${timeBucket},
          ${groupByCol} as series_name,
          if(${totalCountExpr} > 0, ${errorCountExpr} / ${totalCountExpr} * 100, 0) as agg_value
        FROM ${rollup.table}
        WHERE ${whereClause}
        GROUP BY ts, series_name
        ORDER BY ts ASC
      `;

      return this.executeSeriesQuery(sql, params, startMs, endMs);
    }

    const aggExpr = mapMVAggregation(aggType, rollup, "traces");

    const sql = `
      SELECT
        ${timeBucket},
        ${groupByCol} as series_name,
        ${aggExpr} as agg_value
      FROM ${rollup.table}
      WHERE ${whereClause}
      GROUP BY ts, series_name
      ORDER BY ts ASC
    `;

    return this.executeSeriesQuery(sql, params, startMs, endMs);
  }

  /**
   * Traces latency percentiles — returns p50, p75, p90, p95, p99 as separate series.
   *
   * Uses materialized views with quantileMerge for all percentiles.
   */
  async queryTracesLatency(
    filter: TracesGraphFilter = {},
  ): Promise<GraphSeriesResult> {
    const { startMs, endMs, step, params, orgFilter } =
      this.resolveTimeAndOrg(filter);

    const rollup = resolveRollupTable("traces", step);
    const timeBucket = buildTimeBucket(rollup, step, "ts", filter.timezone);
    const [timeFrom, timeTo] = buildTimeConditions(rollup);

    const conditions = [timeFrom, timeTo];
    if (orgFilter) conditions.push(this.adaptOrgFilter(orgFilter, rollup));
    if (filter.serviceName) {
      conditions.push("service_name = {serviceName:String}");
      params.serviceName = filter.serviceName;
    }

    const whereClause = conditions.join(" AND ");

    // Build percentile expressions based on MV vs raw
    const p50Expr = rollup.isMaterializedView ? "quantileMerge(0.5)(p50_duration_ns) / 1000000" : "quantile(0.5)(duration_ns) / 1000000";
    const p75Expr = rollup.isMaterializedView ? "quantileMerge(0.75)(p75_duration_ns) / 1000000" : "quantile(0.75)(duration_ns) / 1000000";
    const p90Expr = rollup.isMaterializedView ? "quantileMerge(0.9)(p90_duration_ns) / 1000000" : "quantile(0.9)(duration_ns) / 1000000";
    const p95Expr = rollup.isMaterializedView ? "quantileMerge(0.95)(p95_duration_ns) / 1000000" : "quantile(0.95)(duration_ns) / 1000000";
    const p99Expr = rollup.isMaterializedView ? "quantileMerge(0.99)(p99_duration_ns) / 1000000" : "quantile(0.99)(duration_ns) / 1000000";
    const avgExpr = rollup.isMaterializedView ? "avgMerge(avg_duration_ns) / 1000000" : "avg(duration_ns) / 1000000";

    const sql = `
      SELECT
        ${timeBucket},
        ${p50Expr} as p50,
        ${p75Expr} as p75,
        ${p90Expr} as p90,
        ${p95Expr} as p95,
        ${p99Expr} as p99,
        ${avgExpr} as avg_ms
      FROM ${rollup.table}
      WHERE ${whereClause}
      GROUP BY ts
      ORDER BY ts ASC
    `;

    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });
      const rows = (await result.json()) as any[];

      const p50Series: Array<[number, number]> = [];
      const p75Series: Array<[number, number]> = [];
      const p90Series: Array<[number, number]> = [];
      const p95Series: Array<[number, number]> = [];
      const p99Series: Array<[number, number]> = [];
      const avgSeries: Array<[number, number]> = [];

      for (const row of rows) {
        const ts = parseClickHouseUtcMs(row.ts);
        p50Series.push([ts, Math.round(Number(row.p50) * 100) / 100]);
        p75Series.push([ts, Math.round(Number(row.p75) * 100) / 100]);
        p90Series.push([ts, Math.round(Number(row.p90) * 100) / 100]);
        p95Series.push([ts, Math.round(Number(row.p95) * 100) / 100]);
        p99Series.push([ts, Math.round(Number(row.p99) * 100) / 100]);
        avgSeries.push([ts, Math.round(Number(row.avg_ms) * 100) / 100]);
      }

      const series: GraphSeries[] = [
        { name: "P50", data: p50Series },
        { name: "P75", data: p75Series },
        { name: "P90", data: p90Series },
        { name: "P95", data: p95Series },
        { name: "P99", data: p99Series },
        { name: "AVG", data: avgSeries },
      ];

      const lastAvg =
        avgSeries.length > 0 ? avgSeries[avgSeries.length - 1][1] : null;

      return { series, value: lastAvg };
    } catch (err) {
      this.logger.error(`queryTracesLatency failed: ${err}`);
      return { series: [], value: null };
    }
  }

  /**
   * Exemplars time-series: exemplar value over time, grouped by metric_name or service_name.
   *
   * Uses materialized views (exemplars_5m, exemplars_15m, exemplars_1h).
   */
  async queryExemplarsSeries(
    filter: ExemplarsGraphFilter = {},
  ): Promise<GraphSeriesResult> {
    const { startMs, endMs, step, params, orgFilter } =
      this.resolveTimeAndOrg(filter);

    const rollup = resolveRollupTable("exemplars", step);
    const timeBucket = buildTimeBucket(rollup, step, "ts", filter.timezone);
    const [timeFrom, timeTo] = buildTimeConditions(rollup);

    const conditions = [timeFrom, timeTo];
    if (orgFilter) conditions.push(this.adaptOrgFilter(orgFilter, rollup));

    if (filter.metricName) {
      conditions.push("metric_name = {metricName:String}");
      params.metricName = filter.metricName;
    }
    if (filter.metricNames && filter.metricNames.length > 0) {
      const placeholders = filter.metricNames
        .map((_, i) => `{mn_${i}:String}`)
        .join(", ");
      conditions.push(`metric_name IN (${placeholders})`);
      filter.metricNames.forEach((n, i) => {
        params[`mn_${i}`] = n;
      });
    }
    if (filter.serviceName) {
      conditions.push("service_name = {serviceName:String}");
      params.serviceName = filter.serviceName;
    }

    const whereClause = conditions.join(" AND ");
    const aggExpr = mapMVAggregation(
      filter.aggregation || "avg",
      rollup,
      "exemplars",
    );
    const groupByCol = this.resolveGroupBy(filter.groupBy, "metric_name", [
      "metric_name",
      "service_name",
    ]);

    const sql = `
      SELECT
        ${timeBucket},
        ${groupByCol} as series_name,
        ${aggExpr} as agg_value
      FROM ${rollup.table}
      WHERE ${whereClause}
      GROUP BY ts, series_name
      ORDER BY ts ASC
    `;

    return this.executeSeriesQuery(sql, params, startMs, endMs);
  }

  /**
   * Exemplars aggregate stats: total count, distinct metrics, distinct services.
   *
   * Uses materialized views for efficient counting.
   */
  async queryExemplarsStats(
    filter: ExemplarsGraphFilter = {},
  ): Promise<{
    totalCount: number;
    distinctMetrics: number;
    distinctServices: number;
  }> {
    const now = Date.now();
    const startMs = Math.floor(filter.startMs || now - 3600000);
    const endMs = Math.floor(filter.endMs || now);
    const step = validateStepParam(recommendedStep(startMs, endMs));
    const rollup = resolveRollupTable("exemplars", step);
    const [timeFrom, timeTo] = buildTimeConditions(rollup);

    const params: Record<string, string> = {
      startMs: String(startMs),
      endMs: String(endMs),
    };

    const conditions = [timeFrom, timeTo];
    if (filter.organizationId) {
      conditions.push("organization_id = {organizationId:String}");
      params.organizationId = filter.organizationId;
    }

    const whereClause = conditions.join(" AND ");
    const countExpr = rollup.isMaterializedView
      ? "countMerge(count)"
      : "count()";

    const sql = `
      SELECT
        ${countExpr} as total_count,
        uniq(metric_name) as distinct_metrics,
        uniq(service_name) as distinct_services
      FROM ${rollup.table}
      WHERE ${whereClause}
    `;

    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });
      const rows = (await result.json()) as any[];
      const row = rows[0] || {};
      return {
        totalCount: Number(row.total_count) || 0,
        distinctMetrics: Number(row.distinct_metrics) || 0,
        distinctServices: Number(row.distinct_services) || 0,
      };
    } catch (err) {
      this.logger.error(`queryExemplarsStats failed: ${err}`);
      return { totalCount: 0, distinctMetrics: 0, distinctServices: 0 };
    }
  }

  /**
   * Generic single-value aggregate (for stat/gauge widgets).
   *
   * Uses the largest suitable MV to minimise rows scanned.
   */
  async queryStatValue(
    signal: GraphSignalType,
    filter: BaseGraphFilter & { metricName?: string } = {},
  ): Promise<GraphSeriesResult> {
    const now = Date.now();
    // Floor to integers — ClickHouse UInt64 params reject decimals
    const startMs = Math.floor(filter.startMs || now - 3600000);
    const endMs = Math.floor(filter.endMs || now);
    const params: Record<string, string> = {
      startMs: String(startMs),
      endMs: String(endMs),
    };

    const hasOrg = filter.organizationId && filter.organizationId !== "";
    if (hasOrg) params.organizationId = filter.organizationId!;

    // Pick the largest MV to minimise rows scanned for a total count
    const step = validateStepParam(recommendedStep(startMs, endMs));
    const rollup = resolveRollupTable(
      signal === "metrics" ? "metrics" : signal,
      step,
    );
    const [timeFrom, timeTo] = buildTimeConditions(rollup);
    const orgCond = hasOrg
      ? "AND organization_id = {organizationId:String}"
      : "";

    let sql: string;

    switch (signal) {
      case "metrics": {
        const metricFilter = (filter as MetricsGraphFilter).metricName
          ? "AND metric_name = {metricName:String}"
          : "";
        if ((filter as MetricsGraphFilter).metricName) {
          params.metricName = (filter as MetricsGraphFilter).metricName!;
        }

        const countExpr = !rollup.isMaterializedView
          ? "count()"
          : rollup.engineType === "summing"
            ? "sum(count)"
            : "countMerge(count)";

        sql = `
          SELECT ${countExpr} as value
          FROM ${rollup.table}
          WHERE ${timeFrom} AND ${timeTo}
            ${orgCond} ${metricFilter}
        `;
        break;
      }
      case "logs": {
        const countExpr = !rollup.isMaterializedView
          ? "count()"
          : rollup.engineType === "summing"
            ? "sum(count)"
            : "countMerge(count)";

        sql = `
          SELECT ${countExpr} as value
          FROM ${rollup.table}
          WHERE ${timeFrom} AND ${timeTo}
            ${orgCond}
        `;
        break;
      }
      case "traces": {
        const countExpr = !rollup.isMaterializedView
          ? "count()"
          : rollup.engineType === "summing"
            ? "sum(count)"
            : "countMerge(count)";

        sql = `
          SELECT ${countExpr} as value
          FROM ${rollup.table}
          WHERE ${timeFrom} AND ${timeTo}
            ${orgCond}
        `;
        break;
      }
      default:
        return { series: [], value: 0 };
    }

    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });
      const rows = (await result.json()) as any[];
      const value = Number(rows[0]?.value) || 0;
      return { series: [], value };
    } catch (err) {
      this.logger.error(`queryStatValue failed: ${err}`);
      return { series: [], value: 0 };
    }
  }

  /**
   * Generic series router — dispatches to the correct signal handler.
   */
  async querySeries(
    signal: GraphSignalType,
    filter: MetricsGraphFilter | LogsGraphFilter | TracesGraphFilter | ExemplarsGraphFilter = {},
  ): Promise<GraphSeriesResult> {
    switch (signal) {
      case "metrics":
        return this.queryMetricsSeries(filter as MetricsGraphFilter);
      case "logs":
        return this.queryLogsSeries(filter as LogsGraphFilter);
      case "traces":
        return this.queryTracesSeries(filter as TracesGraphFilter);
      case "exemplars":
        return this.queryExemplarsSeries(filter as ExemplarsGraphFilter);
      default:
        return { series: [], value: null };
    }
  }

  // ─── Monitor (RED) Endpoints ────────────────────────────────────────

  /**
   * Combined RED metrics per time bucket for a given service.
   * Returns latency percentiles, error rate, and request rate in a single query.
   */
  async queryTraceMonitorMetrics(filter: {
    organizationId?: string;
    startMs?: number;
    endMs?: number;
    serviceName: string;
    spanKind?: string;
  }): Promise<
    Array<{
      timestamp: number;
      latency: { p50: number; p75: number; p90: number; p95: number; p99: number; avg: number };
      errorRate: number;
      errorRateAvg: number;
      requestRate: number;
      requestRateAvg: number;
    }>
  > {
    const now = Date.now();
    const startMs = Math.floor(filter.startMs || now - 3600000);
    const endMs = Math.floor(filter.endMs || now);
    const step = validateStepParam(recommendedStep(startMs, endMs));

    const params: Record<string, string> = {
      startMs: String(startMs),
      endMs: String(endMs),
      serviceName: filter.serviceName,
    };

    const conditions = [
      `timestamp >= fromUnixTimestamp64Milli(toUInt64({startMs:String}))`,
      `timestamp <= fromUnixTimestamp64Milli(toUInt64({endMs:String}))`,
      `service_name = {serviceName:String}`,
    ];

    if (filter.organizationId) {
      conditions.push("organization_id = {organizationId:String}");
      params.organizationId = filter.organizationId;
    }

    if (filter.spanKind) {
      conditions.push("upper(toString(span_kind)) = {spanKind:String}");
      params.spanKind = filter.spanKind.toUpperCase();
    }

    const whereClause = conditions.join(" AND ");

    const sql = `
      SELECT
        ts,
        p50, p75, p90, p95, p99, avg_latency,
        error_rate,
        avg(error_rate) OVER () as error_rate_avg,
        request_rate,
        avg(request_rate) OVER () as request_rate_avg
      FROM (
        SELECT
          toStartOfInterval(timestamp, INTERVAL ${step} SECOND) as ts,
          quantile(0.5)(duration_ns) / 1000000 as p50,
          quantile(0.75)(duration_ns) / 1000000 as p75,
          quantile(0.9)(duration_ns) / 1000000 as p90,
          quantile(0.95)(duration_ns) / 1000000 as p95,
          quantile(0.99)(duration_ns) / 1000000 as p99,
          avg(duration_ns) / 1000000 as avg_latency,
          if(count() > 0, countIf(status_code = 'ERROR') / count(), 0) as error_rate,
          count() / ${step} as request_rate
        FROM traces
        WHERE ${whereClause}
        GROUP BY ts
      )
      ORDER BY ts ASC
    `;

    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });
      const rows = (await result.json()) as any[];

      return rows.map((row) => ({
        timestamp: parseClickHouseUtcMs(row.ts),
        latency: {
          p50: Math.round(Number(row.p50) * 100) / 100,
          p75: Math.round(Number(row.p75) * 100) / 100,
          p90: Math.round(Number(row.p90) * 100) / 100,
          p95: Math.round(Number(row.p95) * 100) / 100,
          p99: Math.round(Number(row.p99) * 100) / 100,
          avg: Math.round(Number(row.avg_latency) * 100) / 100,
        },
        errorRate: Math.round(Number(row.error_rate) * 100 * 100) / 100,
        errorRateAvg: Math.round(Number(row.error_rate_avg) * 100 * 100) / 100,
        requestRate: Math.round(Number(row.request_rate) * 100) / 100,
        requestRateAvg: Math.round(Number(row.request_rate_avg) * 100) / 100,
      }));
    } catch (err) {
      this.logger.error(`queryTraceMonitorMetrics failed: ${err}`);
      return [];
    }
  }

  /**
   * Per-operation RED metrics for a given service.
   * Returns latency percentiles, error rate, request rate, and impact score per operation.
   */
  async queryTraceOperationMetrics(filter: {
    organizationId?: string;
    startMs?: number;
    endMs?: number;
    serviceName: string;
    spanKind?: string;
  }): Promise<
    Array<{
      service: string;
      operation: string;
      spanKind: string;
      latencyP50: number;
      latencyP75: number;
      latencyP90: number;
      latencyP95: number;
      latencyP99: number;
      latencyAvg: number;
      errorRate: number;
      requestRate: number;
      impactScore: number;
    }>
  > {
    const now = Date.now();
    const startMs = Math.floor(filter.startMs || now - 3600000);
    const endMs = Math.floor(filter.endMs || now);
    const timeRangeSec = Math.max((endMs - startMs) / 1000, 1);

    const params: Record<string, string> = {
      startMs: String(startMs),
      endMs: String(endMs),
      serviceName: filter.serviceName,
    };

    const conditions = [
      `timestamp >= fromUnixTimestamp64Milli(toUInt64({startMs:String}))`,
      `timestamp <= fromUnixTimestamp64Milli(toUInt64({endMs:String}))`,
      `service_name = {serviceName:String}`,
    ];

    if (filter.organizationId) {
      conditions.push("organization_id = {organizationId:String}");
      params.organizationId = filter.organizationId;
    }

    if (filter.spanKind) {
      conditions.push("upper(toString(span_kind)) = {spanKind:String}");
      params.spanKind = filter.spanKind.toUpperCase();
    }

    const whereClause = conditions.join(" AND ");

    const sql = `
      SELECT
        service_name,
        span_name,
        toString(span_kind) as sk,
        quantile(0.5)(duration_ns) / 1000000 as p50,
        quantile(0.75)(duration_ns) / 1000000 as p75,
        quantile(0.9)(duration_ns) / 1000000 as p90,
        quantile(0.95)(duration_ns) / 1000000 as p95,
        quantile(0.99)(duration_ns) / 1000000 as p99,
        avg(duration_ns) / 1000000 as avg_latency,
        if(count() > 0, countIf(status_code = 'ERROR') / count() * 100, 0) as error_rate,
        count() / ${timeRangeSec} as request_rate
      FROM traces
      WHERE ${whereClause}
      GROUP BY service_name, span_name, span_kind
      ORDER BY request_rate DESC
    `;

    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });
      const rows = (await result.json()) as any[];

      return rows.map((row) => {
        const errRate = Math.round(Number(row.error_rate) * 100) / 100;
        const reqRate = Math.round(Number(row.request_rate) * 100) / 100;
        return {
          service: String(row.service_name),
          operation: String(row.span_name),
          spanKind: String(row.sk || "INTERNAL").toLowerCase(),
          latencyP50: Math.round(Number(row.p50) * 100) / 100,
          latencyP75: Math.round(Number(row.p75) * 100) / 100,
          latencyP90: Math.round(Number(row.p90) * 100) / 100,
          latencyP95: Math.round(Number(row.p95) * 100) / 100,
          latencyP99: Math.round(Number(row.p99) * 100) / 100,
          latencyAvg: Math.round(Number(row.avg_latency) * 100) / 100,
          errorRate: errRate,
          requestRate: reqRate,
          impactScore: Math.round(reqRate * (1 + errRate / 100) * 100) / 100,
        };
      });
    } catch (err) {
      this.logger.error(`queryTraceOperationMetrics failed: ${err}`);
      return [];
    }
  }

  // ─── Private Helpers ────────────────────────────────────────────────

  private resolveTimeAndOrg(filter: BaseGraphFilter): {
    startMs: number;
    endMs: number;
    step: number;
    params: Record<string, string>;
    orgFilter: string | null;
  } {
    const now = Date.now();
    // Floor to integers — ClickHouse UInt64 params reject decimals
    const startMs = Math.floor(filter.startMs || now - 3600000);
    const endMs = Math.floor(filter.endMs || now);

    // Use the larger of: frontend-provided step OR auto-recommended step for the range.
    // This prevents the frontend sending step=60 over a multi-hour window from falling
    // back to the raw table when a materialized view (e.g. traces_5m at 300s) exists.
    const recommended = recommendedStep(startMs, endMs);
    const step = Math.max(filter.stepSeconds || recommended, recommended);

    const params: Record<string, string> = {
      startMs: String(startMs),
      endMs: String(endMs),
    };

    const hasOrg = filter.organizationId && filter.organizationId !== "";
    let orgFilter: string | null = null;
    if (hasOrg) {
      orgFilter = "organization_id = {organizationId:String}";
      params.organizationId = filter.organizationId!;
    }

    return { startMs, endMs, step, params, orgFilter };
  }

  /** Create a raw-table resolution (bypass MV) */
  private rawResolution(baseTable: string): RollupResolution {
    return {
      table: baseTable,
      timestampCol: "timestamp",
      isMaterializedView: false,
      engineType: "raw",
      intervalSeconds: 0,
      hasPercentiles: false,
    };
  }

  /** Adapt org filter string for MV (org column exists in all MVs) */
  private adaptOrgFilter(
    _orgFilter: string,
    _rollup: RollupResolution,
  ): string {
    return "organization_id = {organizationId:String}";
  }

  private resolveGroupBy(
    groupBy: string | undefined,
    defaultCol: string,
    allowedCols: string[],
  ): string {
    if (!groupBy) return defaultCol;
    if (allowedCols.includes(groupBy)) return groupBy;

    // Support labels-based groupBy for kubernetes_metrics.
    // The `labels` column is a Map(String, String). When groupBy is a known
    // label key (not a top-level column), we emit labels['key'] so ClickHouse
    // groups by the label value.  The MVs already include `labels` in their
    // GROUP BY / ORDER BY (migration 1711000000029), so this is MV-safe.
    const KNOWN_LABEL_KEYS = new Set([
      "qos_class",
      "reason",
      "phase",
      "status",
      "condition",
      "storage_class",
      "container_name",
      "container",
      "node_id",
      "code",
      "verb",
      "rcode",
    ]);
    if (KNOWN_LABEL_KEYS.has(groupBy)) {
      return `labels['${groupBy}']`;
    }

    return defaultCol;
  }

  private async executeSeriesQuery(
    sql: string,
    params: Record<string, string>,
    _startMs: number,
    _endMs: number,
  ): Promise<GraphSeriesResult> {
    // Cache key: hash of SQL + ALL params (quantized to 60s).
    // CRITICAL: hash the FULL params JSON — a prefix slice silently dropped
    // the discriminating fields (metricName starts ~char 120 of the JSON,
    // so a 48-char truncation made every metric share ONE cache entry).
    const sb = Math.floor((_startMs || 0) / 60000);
    const eb = Math.floor((_endMs || 0) / 60000);
    const paramsHash = createHash("sha256")
      .update(JSON.stringify(params))
      .digest("base64url")
      .slice(0, 43); // 43 base64url chars = full 256-bit digest, no truncation loss
    const cacheKey = `telemetry:graph:${params.organizationId || "all"}:${sb}:${eb}:${Buffer.from(sql.slice(0, 120)).toString("base64url").slice(0, 32)}:${paramsHash}`;
    return this.cacheService.getOrSet(cacheKey, () => this.runSeriesQuery(sql, params), { ttl: 60 });
  }

  private async runSeriesQuery(
    sql: string,
    params: Record<string, string>,
  ): Promise<GraphSeriesResult> {
    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });
      const rows = (await result.json()) as any[];

      // Group rows into series by series_name
      const seriesMap = new Map<string, Array<[number, number]>>();

      for (const row of rows) {
        const ts = parseClickHouseUtcMs(row.ts);
        const name = String(row.series_name || "total");
        const value = Number(row.agg_value) || 0;

        if (!seriesMap.has(name)) {
          seriesMap.set(name, []);
        }
        seriesMap.get(name)!.push([ts, Math.round(value * 100) / 100]);
      }

      const series: GraphSeries[] = Array.from(seriesMap.entries()).map(
        ([name, data]) => ({ name, data }),
      );

      // Compute single aggregate value (last value of first series)
      let value: number | null = null;
      if (series.length > 0 && series[0].data.length > 0) {
        const allValues = series.flatMap((s) => s.data.map((d) => d[1]));
        value = allValues.reduce((a, b) => a + b, 0);
      }

      return { series, value };
    } catch (err) {
      this.logger.error(`executeSeriesQuery failed: ${err}`);
      return { series: [], value: null };
    }
  }

  /**
   * Latency distribution heatmap over time.
   * Returns one row per (time bucket × latency bucket × isError) combination.
   * Latency buckets match frontend labels: 0, 5ms, 10ms, 25ms, 50ms, 100ms,
   * 0.25s, 0.5s, 1s, 2.5s, 5s, >10s  (note: "10s" label is intentionally skipped —
   * the frontend bucket "10s" has min==max==10000ms, making it unreachable;
   * ">10s" covers duration_ns >= 10 000 000 000).
   */
  async queryTracesHeatmap(filter: {
    organizationId?: string;
    startMs?: number;
    endMs?: number;
    serviceName?: string;
  }): Promise<
    Array<{
      timestamp: number;
      latencyBucket: string;
      count: number;
      isError: boolean;
    }>
  > {
    const now = Date.now();
    const startMs = Math.floor(filter.startMs || now - 3600000);
    const endMs = Math.floor(filter.endMs || now);
    const step = validateStepParam(recommendedStep(startMs, endMs));

    const params: Record<string, string> = {
      startMs: String(startMs),
      endMs: String(endMs),
    };

    const conditions = [
      `timestamp >= fromUnixTimestamp64Milli(toUInt64({startMs:String}))`,
      `timestamp <= fromUnixTimestamp64Milli(toUInt64({endMs:String}))`,
    ];

    if (filter.organizationId) {
      conditions.push("organization_id = {organizationId:String}");
      params.organizationId = filter.organizationId;
    }

    if (filter.serviceName) {
      conditions.push("service_name = {serviceName:String}");
      params.serviceName = filter.serviceName;
    }

    const whereClause = conditions.join(" AND ");

    const sql = `
      SELECT
        toStartOfInterval(timestamp, INTERVAL ${step} SECOND) AS ts,
        multiIf(
          duration_ns < 5000000,     '0',
          duration_ns < 10000000,    '5ms',
          duration_ns < 25000000,    '10ms',
          duration_ns < 50000000,    '25ms',
          duration_ns < 100000000,   '50ms',
          duration_ns < 250000000,   '100ms',
          duration_ns < 500000000,   '0.25s',
          duration_ns < 1000000000,  '0.5s',
          duration_ns < 2500000000,  '1s',
          duration_ns < 5000000000,  '2.5s',
          duration_ns < 10000000000, '5s',
          '>10s'
        ) AS latency_bucket,
        (status_code = 'ERROR') AS is_error,
        count() AS cnt
      FROM traces
      WHERE ${whereClause}
      GROUP BY ts, latency_bucket, is_error
      ORDER BY ts ASC
    `;

    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: this.chSettings,
      });
      const rows = (await result.json()) as any[];

      return rows.map((row) => ({
        timestamp: parseClickHouseUtcMs(row.ts),
        latencyBucket: String(row.latency_bucket),
        count: Number(row.cnt),
        isError: Boolean(Number(row.is_error)),
      }));
    } catch (err) {
      this.logger.error(`queryTracesHeatmap failed: ${err}`);
      return [];
    }
  }
}
