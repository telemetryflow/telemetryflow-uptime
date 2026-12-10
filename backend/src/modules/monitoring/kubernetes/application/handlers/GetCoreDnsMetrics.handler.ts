import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { GetCoreDnsMetricsQuery } from "../queries/GetCoreDnsMetrics.query";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { resolvePrometheusRollup } from "@/shared/clickhouse/resolve-rollup-table";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";
import {
  IClusterRepository,
  CLUSTER_REPOSITORY,
} from "../../domain/repositories";
import type { TimeSeriesPoint } from "./GetApiServerMetrics.handler";

export interface CoreDnsMetricsResponse {
  healthStatus: number;
  requestsPerSec: TimeSeriesPoint[];
  responsesByRcode: TimeSeriesPoint[];
  durationP99: TimeSeriesPoint[];
  cacheHitsMisses: TimeSeriesPoint[];
  errorRate: TimeSeriesPoint[];
  upstreamRequests: TimeSeriesPoint[];
  cpuUsage: TimeSeriesPoint[];
  memoryUsage: TimeSeriesPoint[];
  // Stat cards
  totalRequestsPerSec: number;
  cacheHitRatePercent: number;
  avgDurationMs: number;
  podCount: number;
}

import { CHART_COLORS as COLORS } from "@/shared/utils/chart-colors";

// ── ClickHouse MV selector based on interval param ───────────────────────────
interface MvConfig {
  mv: string;
  timeCol: string;
  intervalSql: string;
  stepSql: string; // time bucket size for raw-table queries
}

function getMvConfig(interval: string): MvConfig {
  switch (interval) {
    case "5m":
      return {
        mv: "kubernetes_metrics_1m",
        timeCol: "one_minute",
        intervalSql: "5 MINUTE",
        stepSql: "1 MINUTE",
      };
    case "15m":
      return {
        mv: "kubernetes_metrics_1m",
        timeCol: "one_minute",
        intervalSql: "15 MINUTE",
        stepSql: "1 MINUTE",
      };
    case "30m":
      return {
        mv: "kubernetes_metrics_1m",
        timeCol: "one_minute",
        intervalSql: "30 MINUTE",
        stepSql: "1 MINUTE",
      };
    case "3h":
      return {
        mv: "kubernetes_metrics_1m",
        timeCol: "one_minute",
        intervalSql: "3 HOUR",
        stepSql: "5 MINUTE",
      };
    case "6h":
      return {
        mv: "kubernetes_metrics_1h",
        timeCol: "hour",
        intervalSql: "6 HOUR",
        stepSql: "10 MINUTE",
      };
    case "12h":
      return {
        mv: "kubernetes_metrics_1h",
        timeCol: "hour",
        intervalSql: "12 HOUR",
        stepSql: "20 MINUTE",
      };
    case "24h":
      return {
        mv: "kubernetes_metrics_6h",
        timeCol: "six_hours",
        intervalSql: "24 HOUR",
        stepSql: "1 HOUR",
      };
    case "2d":
      return {
        mv: "kubernetes_metrics_1d",
        timeCol: "day",
        intervalSql: "2 DAY",
        stepSql: "2 HOUR",
      };
    case "7d":
      return {
        mv: "kubernetes_metrics_1d",
        timeCol: "day",
        intervalSql: "7 DAY",
        stepSql: "6 HOUR",
      };
    case "14d":
      return {
        mv: "kubernetes_metrics_1d",
        timeCol: "day",
        intervalSql: "14 DAY",
        stepSql: "12 HOUR",
      };
    case "30d":
      return {
        mv: "kubernetes_metrics_1d",
        timeCol: "day",
        intervalSql: "30 DAY",
        stepSql: "1 DAY",
      };
    case "90d":
      return {
        mv: "kubernetes_metrics_1d",
        timeCol: "day",
        intervalSql: "90 DAY",
        stepSql: "3 DAY",
      };
    default:
      return {
        mv: "kubernetes_metrics_1m",
        timeCol: "one_minute",
        intervalSql: "1 HOUR",
        stepSql: "1 MINUTE",
      };
  }
}

function buildTimeSeries(
  rows: Array<{
    ts_ms: string | number;
    label: string;
    avg_val: string | number;
  }>,
): TimeSeriesPoint[] {
  const groups: Record<string, Array<[number, number]>> = {};
  for (const row of rows) {
    const label = row.label || "default";
    if (!groups[label]) groups[label] = [];
    groups[label].push([
      Number(row.ts_ms),
      Math.round(Number(row.avg_val) * 10000) / 10000,
    ]);
  }
  return Object.entries(groups).map(([name, data], i) => ({
    name,
    data,
    color: COLORS[i % COLORS.length],
  }));
}

const EMPTY: CoreDnsMetricsResponse = {
  healthStatus: 0,
  requestsPerSec: [],
  responsesByRcode: [],
  durationP99: [],
  cacheHitsMisses: [],
  errorRate: [],
  upstreamRequests: [],
  cpuUsage: [],
  memoryUsage: [],
  totalRequestsPerSec: 0,
  cacheHitRatePercent: 0,
  avgDurationMs: 0,
  podCount: 0,
};

@QueryHandler(GetCoreDnsMetricsQuery)
export class GetCoreDnsMetricsHandler implements IQueryHandler<GetCoreDnsMetricsQuery> {
  private readonly logger = new Logger(GetCoreDnsMetricsHandler.name);
  private readonly cache = getModuleCache("kubernetes");

  constructor(
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepository: IClusterRepository,
    private readonly clickhouse: ClickHouseService,
  ) {}

  async execute(
    query: GetCoreDnsMetricsQuery,
  ): Promise<CoreDnsMetricsResponse> {
    const cacheKey = MetricsCache.buildKey({
      org: query.organizationId,
      ws: query.workspaceId,
      interval: query.interval,
    });
    const cached = this.cache.get<CoreDnsMetricsResponse>(cacheKey);
    if (cached !== undefined) return cached;

    const result = await this.executeUncached(query);
    this.cache.set(cacheKey, result);
    return result;
  }

  private async executeUncached(
    query: GetCoreDnsMetricsQuery,
  ): Promise<CoreDnsMetricsResponse> {
    // 1. Fetch cluster IDs for the organization
    const { clusters } = await this.clusterRepository.findAll(
      {
        organizationId: query.organizationId,
        workspaceId: query.workspaceId,
      },
      { page: 1, limit: 10000 },
    );

    if (clusters.length === 0) {
      return { ...EMPTY };
    }

    const clusterIdList = clusters
      .map((c) => `'${c.getId().toString()}'`)
      .join(", ");

    const { timeCol, intervalSql, stepSql } = getMvConfig(query.interval);
    const rawDb = this.clickhouse.qualifyTable("kubernetes_metrics");

    try {
      // ── Prometheus fallback MV: resolve to a REAL prometheus_metrics rollup.
      // prometheus_metrics only has _1m/_1h/_1d (no _5m/_15m/_6h), so a blind
      // name-replace of the k8s MV (e.g. kubernetes_metrics_6h → prometheus_metrics_6h)
      // would hit a non-existent table and silently yield empty 24h series.
      const promRollup = resolvePrometheusRollup(timeCol);
      const promTimeCol = promRollup.timestampCol;
      const promMvDb = this.clickhouse.qualifyTable(promRollup.table);

      /**
       * Fetch time series for a CoreDNS metric.
       * Strategy:
       * 1. Try raw kubernetes_metrics table with time bucketing (labels available)
       * 2. Fallback to prometheus_metrics MV if available
       */
      const fetchSeries = async (
        metricName: string,
        labelKey: string | null, // null = no label grouping, just single series
        promMetricName?: string,
      ): Promise<TimeSeriesPoint[]> => {
        // 1. Query raw kubernetes_metrics table (labels are available here)
        const labelSelect = labelKey
          ? `labels['${labelKey}']`
          : `'total'`;
        const labelGroupBy = labelKey
          ? `, labels['${labelKey}']`
          : "";

        const res = await this.clickhouse.getClient().query({
          query: `
            SELECT
              toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL ${stepSql})) * 1000 AS ts_ms,
              ${labelSelect} AS label,
              avg(value) AS avg_val
            FROM ${rawDb}
            WHERE metric_name = '${metricName}'
              AND resource_type = 'coredns'
              AND cluster_id IN (${clusterIdList})
              AND timestamp >= now64(3) - INTERVAL ${intervalSql}
            GROUP BY ts_ms${labelGroupBy}
            ORDER BY ts_ms ASC`,
          format: "JSONEachRow",
        });
        const series = buildTimeSeries((await res.json()) as any[]);
        if (series.length > 0) return series;

        // 2. Fallback: try prometheus_metrics MV (Prometheus remote_write data)
        if (promMetricName) {
          try {
            const promLabelSelect = labelKey
              ? `labels['${labelKey}']`
              : `'total'`;
            const promLabelGroupBy = labelKey
              ? `, labels['${labelKey}']`
              : "";

            const promRes = await this.clickhouse.getClient().query({
              query: `
                SELECT
                  toUnixTimestamp(${promTimeCol}) * 1000 AS ts_ms,
                  ${promLabelSelect} AS label,
                  avgMerge(avg_value) AS avg_val
                FROM ${promMvDb}
                WHERE metric_name = '${promMetricName}'
                  AND labels['job'] = 'coredns'
                  AND organization_id = {orgId:String}
                  AND ${promTimeCol} >= now64(3) - INTERVAL ${intervalSql}
                GROUP BY ts_ms${promLabelGroupBy}
                ORDER BY ts_ms ASC`,
              format: "JSONEachRow",
              query_params: { orgId: query.organizationId },
            });
            return buildTimeSeries((await promRes.json()) as any[]);
          } catch {
            // prometheus_metrics MV may not exist or be empty — ignore
          }
        }
        return [];
      };

      // ── A. Health status (latest snapshot from raw table) ──
      const healthRes = await this.clickhouse.getClient().query({
        query: `
          SELECT avgOrDefault(value) AS v
          FROM ${rawDb}
          WHERE metric_name = 'k8s.coredns.health'
            AND resource_type = 'coredns'
            AND cluster_id IN (${clusterIdList})
            AND timestamp >= now64(3) - INTERVAL 5 MINUTE`,
        format: "JSONEachRow",
      });
      const healthStatus = Math.round(
        Number(((await healthRes.json()) as any[])[0]?.v ?? 0),
      );

      // ── B. Time series (all in parallel) ──
      const [
        requestsPerSec,
        responsesByRcode,
        durationP99,
        cacheHitsMisses,
        errorRate,
        upstreamRequests,
        cpuUsage,
        memoryUsage,
      ] = await Promise.all([
        // Scalar metrics: no label grouping (agent sends single value)
        fetchSeries(
          "k8s.coredns.requests_per_sec",
          null, // no label — agent doesn't set proto label
          "coredns_dns_requests_total",
        ),
        // Label-based: rcode is set by agent
        fetchSeries(
          "k8s.coredns.requests_by_rcode",
          "rcode",
          "coredns_dns_responses_total",
        ),
        fetchSeries(
          "k8s.coredns.duration_ms",
          null, // no server label from agent
          "coredns_dns_request_duration_seconds_bucket",
        ),
        fetchSeries(
          "k8s.coredns.cache_hit_rate",
          null, // no type label from agent
          "coredns_cache_hits_total",
        ),
        fetchSeries(
          "k8s.coredns.error_rate",
          null, // no server label from agent
          "coredns_dns_responses_total",
        ),
        fetchSeries(
          "k8s.coredns.upstream_requests_per_sec",
          null, // no 'to' label from agent
          "coredns_forward_requests_total",
        ),
        fetchSeries(
          "k8s.coredns.cpu_usage",
          null, // no instance label from agent
          "process_cpu_seconds_total",
        ),
        fetchSeries(
          "k8s.coredns.memory_usage",
          null, // no instance label from agent
          "process_resident_memory_bytes",
        ),
      ]);

      // ── C. Stat card snapshot values (from raw table, last 5 min) ──
      const statsRes = await this.clickhouse.getClient().query({
        query: `
          SELECT
            metric_name,
            avgOrDefault(value) AS avg_val
          FROM ${rawDb}
          WHERE resource_type = 'coredns'
            AND cluster_id IN (${clusterIdList})
            AND metric_name IN (
              'k8s.coredns.requests_per_sec',
              'k8s.coredns.cache_hit_rate',
              'k8s.coredns.duration_ms',
              'k8s.coredns.pod_count'
            )
            AND timestamp >= now64(3) - INTERVAL 5 MINUTE
          GROUP BY metric_name`,
        format: "JSONEachRow",
      });
      const statsRows = (await statsRes.json()) as Array<{
        metric_name: string;
        avg_val: string | number;
      }>;

      const statMap: Record<string, number> = {};
      for (const row of statsRows) {
        statMap[row.metric_name] = Number(row.avg_val);
      }

      return {
        healthStatus,
        requestsPerSec,
        responsesByRcode,
        durationP99,
        cacheHitsMisses,
        errorRate,
        upstreamRequests,
        cpuUsage,
        memoryUsage,
        totalRequestsPerSec:
          Math.round((statMap["k8s.coredns.requests_per_sec"] ?? 0) * 100) /
          100,
        cacheHitRatePercent:
          Math.round((statMap["k8s.coredns.cache_hit_rate"] ?? 0) * 100) / 100,
        avgDurationMs:
          Math.round((statMap["k8s.coredns.duration_ms"] ?? 0) * 100) / 100,
        podCount: Math.round(statMap["k8s.coredns.pod_count"] ?? 0),
      };
    } catch (err) {
      this.logger.warn(`GetCoreDnsMetrics ClickHouse query failed: ${err}`);
      return { ...EMPTY };
    }
  }
}
