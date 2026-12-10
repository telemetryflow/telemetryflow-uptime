import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { GetApiServerMetricsQuery } from "../queries/GetApiServerMetrics.query";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { resolvePrometheusRollup } from "@/shared/clickhouse/resolve-rollup-table";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";
import {
  IClusterRepository,
  CLUSTER_REPOSITORY,
} from "../../domain/repositories";

export interface TimeSeriesPoint {
  name: string;
  data: Array<[number, number]>;
  color?: string;
}

export interface ApiServerMetricsResponse {
  // Health
  healthStatus: number; // 1 = up, 0 = down
  // Time series
  requestsByCode: TimeSeriesPoint[];
  requestsByVerb: TimeSeriesPoint[];
  latencyByVerb: TimeSeriesPoint[];
  latencyByInstance: TimeSeriesPoint[];
  errorsByInstance: TimeSeriesPoint[];
  errorsByVerb: TimeSeriesPoint[];
  workQueue: TimeSeriesPoint[];
  cpuUsage: TimeSeriesPoint[];
  memoryUsage: TimeSeriesPoint[];
  requestsStacked: TimeSeriesPoint[];
  // Stat card values
  totalRequestsPerSec: number;
  avgLatencyMs: number;
  errorRatePercent: number;
  instanceCount: number;
}

import { CHART_COLORS as COLORS } from "@/shared/utils/chart-colors";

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
        mv: "kubernetes_metrics_1h",
        timeCol: "hour",
        intervalSql: "24 HOUR",
        stepSql: "1 HOUR",
      };
    case "7d":
      return {
        mv: "kubernetes_metrics_1d",
        timeCol: "day",
        intervalSql: "7 DAY",
        stepSql: "6 HOUR",
      };
    case "30d":
      return {
        mv: "kubernetes_metrics_1d",
        timeCol: "day",
        intervalSql: "30 DAY",
        stepSql: "1 DAY",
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
    const label = row.label || "unknown";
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

@QueryHandler(GetApiServerMetricsQuery)
export class GetApiServerMetricsHandler implements IQueryHandler<GetApiServerMetricsQuery> {
  private readonly logger = new Logger(GetApiServerMetricsHandler.name);
  private readonly cache = getModuleCache("kubernetes");

  constructor(
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepository: IClusterRepository,
    private readonly clickhouse: ClickHouseService,
  ) {}

  async execute(
    query: GetApiServerMetricsQuery,
  ): Promise<ApiServerMetricsResponse> {
    const cacheKey = MetricsCache.buildKey({
      org: query.organizationId,
      ws: query.workspaceId,
      interval: query.interval,
    });
    const cached = this.cache.get<ApiServerMetricsResponse>(cacheKey);
    if (cached !== undefined) return cached;

    const result = await this.executeUncached(query);
    this.cache.set(cacheKey, result);
    return result;
  }

  private async executeUncached(
    query: GetApiServerMetricsQuery,
  ): Promise<ApiServerMetricsResponse> {
    const empty: ApiServerMetricsResponse = {
      healthStatus: 0,
      requestsByCode: [],
      requestsByVerb: [],
      latencyByVerb: [],
      latencyByInstance: [],
      errorsByInstance: [],
      errorsByVerb: [],
      workQueue: [],
      cpuUsage: [],
      memoryUsage: [],
      requestsStacked: [],
      totalRequestsPerSec: 0,
      avgLatencyMs: 0,
      errorRatePercent: 0,
      instanceCount: 0,
    };

    try {
      // ── Fetch cluster IDs for this organization ─────────────────────────────
      const { clusters } = await this.clusterRepository.findAll(
        {
          organizationId: query.organizationId,
          workspaceId: query.workspaceId,
        },
        { page: 1, limit: 10000 },
      );

      if (clusters.length === 0) {
        return empty;
      }

      const clusterIdList = clusters
        .map((c) => `'${c.getId().toString()}'`)
        .join(", ");
      const clusterFilter = `AND cluster_id IN (${clusterIdList})`;

      const { mv, timeCol, intervalSql, stepSql } = getMvConfig(query.interval);
      const rawDb = this.clickhouse.qualifyTable("kubernetes_metrics");
      const mvDb = this.clickhouse.qualifyTable(mv);

      // ── Helper: fetch time series from MV using resource_name as label ─────
      const fetchMvSeries = async (
        metricName: string,
      ): Promise<TimeSeriesPoint[]> => {
        const res = await this.clickhouse.getClient().query({
          query: `
            SELECT toUnixTimestamp(${timeCol}) * 1000 AS ts_ms,
                   resource_name AS label,
                   avgMerge(avg_value) AS avg_val
            FROM ${mvDb}
            WHERE metric_name = '${metricName}'
              AND resource_type = 'apiserver'
              AND ${timeCol} >= now64(3) - INTERVAL ${intervalSql} ${clusterFilter}
            GROUP BY ts_ms, label ORDER BY ts_ms ASC`,
          format: "JSONEachRow",
        });
        return buildTimeSeries((await res.json()) as any[]);
      };

      // ── Helper: fetch time series from raw table using labels[key] ─────────
      const fetchRawLabelSeries = async (
        metricName: string,
        labelKey: string,
      ): Promise<TimeSeriesPoint[]> => {
        const res = await this.clickhouse.getClient().query({
          query: `
            SELECT toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL ${stepSql})) * 1000 AS ts_ms,
                   labels['${labelKey}'] AS label,
                   avg(value) AS avg_val
            FROM ${rawDb}
            WHERE metric_name = '${metricName}'
              AND resource_type = 'apiserver'
              AND timestamp >= now64(3) - INTERVAL ${intervalSql} ${clusterFilter}
            GROUP BY ts_ms, label ORDER BY ts_ms ASC`,
          format: "JSONEachRow",
        });
        return buildTimeSeries((await res.json()) as any[]);
      };

      // ── Health: latest k8s.apiserver.health value ───────────────────────────
      const healthRes = await this.clickhouse.getClient().query({
        query: `SELECT avgMerge(avg_value) AS v FROM ${mvDb}
                WHERE metric_name = 'k8s.apiserver.health'
                  AND resource_type = 'apiserver'
                  AND ${timeCol} >= now64(3) - INTERVAL 5 MINUTE ${clusterFilter}`,
        format: "JSONEachRow",
      });
      const healthRows = (await healthRes.json()) as Array<{ v: number }>;
      const healthStatus = Math.round(Number(healthRows[0]?.v ?? 0));

      // ── Time series queries (all in parallel) ──────────────────────────────
      const [
        requestsByCode,
        requestsByVerb,
        latencyByInstance,
        errorsByInstance,
        workQueue,
        cpuUsage,
        memoryUsage,
        requestsStacked,
      ] = await Promise.all([
        // Labels-based: query raw table (labels['code'] and labels['verb'])
        fetchRawLabelSeries("k8s.apiserver.requests_by_code", "code"),
        fetchRawLabelSeries("k8s.apiserver.requests_by_verb", "verb"),
        // Instance-based: use MV with resource_name
        fetchMvSeries("k8s.apiserver.latency_ms"),
        fetchMvSeries("k8s.apiserver.error_rate"),
        fetchMvSeries("k8s.apiserver.work_queue_depth"),
        fetchMvSeries("k8s.apiserver.cpu_usage"),
        fetchMvSeries("k8s.apiserver.memory_usage"),
        fetchMvSeries("k8s.apiserver.requests_per_sec"),
      ]);

      // Latency/error by verb: these metrics are per-instance in resource_name,
      // no verb label. We can derive a single "all" series from the MV.
      const latencyByVerb = latencyByInstance.length > 0
        ? latencyByInstance
        : [];
      const errorsByVerb = errorsByInstance.length > 0
        ? errorsByInstance
        : [];

      // ── Snapshot stats (last 5 minutes) ─────────────────────────────────────
      const snapRes = await this.clickhouse.getClient().query({
        query: `
          SELECT
            avgMerge(avg_value) AS avg_rps
          FROM ${mvDb}
          WHERE metric_name = 'k8s.apiserver.requests_per_sec'
            AND resource_type = 'apiserver'
            AND ${timeCol} >= now64(3) - INTERVAL 5 MINUTE ${clusterFilter}`,
        format: "JSONEachRow",
      });
      const snap = ((await snapRes.json()) as any[])[0];

      const latSnapRes = await this.clickhouse.getClient().query({
        query: `
          SELECT
            avgMerge(avg_value) AS avg_lat
          FROM ${mvDb}
          WHERE metric_name = 'k8s.apiserver.latency_ms'
            AND resource_type = 'apiserver'
            AND ${timeCol} >= now64(3) - INTERVAL 5 MINUTE ${clusterFilter}`,
        format: "JSONEachRow",
      });
      const latSnap = ((await latSnapRes.json()) as any[])[0];

      const errSnapRes = await this.clickhouse.getClient().query({
        query: `
          SELECT
            avgMerge(avg_value) AS avg_err
          FROM ${mvDb}
          WHERE metric_name = 'k8s.apiserver.error_rate'
            AND resource_type = 'apiserver'
            AND ${timeCol} >= now64(3) - INTERVAL 5 MINUTE ${clusterFilter}`,
        format: "JSONEachRow",
      });
      const errSnap = ((await errSnapRes.json()) as any[])[0];

      const instanceSet = new Set(requestsStacked.map((s) => s.name));

      // ── Fallback: if no K8s data at all, try prometheus_metrics ─────────────
      const hasK8sData =
        requestsByCode.length > 0 ||
        requestsByVerb.length > 0 ||
        requestsStacked.length > 0;
      if (!hasK8sData) {
        try {
          // Resolve to a REAL prometheus_metrics rollup (_1m/_1h/_1d only —
          // no _5m/_15m/_6h), never a blind name-replace of the k8s MV.
          const promRollup = resolvePrometheusRollup(timeCol);
          const promTimeCol = promRollup.timestampCol;
          const promMv = this.clickhouse.qualifyTable(promRollup.table);
          const promFetch = async (
            metricName: string,
            labelKey: string,
          ): Promise<TimeSeriesPoint[]> => {
            const r = await this.clickhouse.getClient().query({
              query: `SELECT toUnixTimestamp(${promTimeCol}) * 1000 AS ts_ms, labels['${labelKey}'] AS label, avgMerge(avg_value) AS avg_val
                      FROM ${promMv}
                      WHERE metric_name = '${metricName}' AND labels['job'] = 'apiserver'
                        AND organization_id = {orgId:String}
                        AND ${promTimeCol} >= now64(3) - INTERVAL ${intervalSql}
                      GROUP BY ts_ms, label ORDER BY ts_ms ASC`,
              format: "JSONEachRow",
              query_params: { orgId: query.organizationId },
            });
            return buildTimeSeries((await r.json()) as any[]);
          };
          const [pRC, pRV, pLV, pLI, pEI, pEV, pWQ, pCPU, pMEM, pST] =
            await Promise.all([
              promFetch("apiserver_request_total", "code"),
              promFetch("apiserver_request_total", "verb"),
              promFetch("apiserver_request_duration_seconds_avg", "verb"),
              promFetch("apiserver_request_duration_seconds_avg", "instance"),
              promFetch("apiserver_request_total_5xx_ratio", "instance"),
              promFetch("apiserver_request_total_5xx_ratio", "verb"),
              promFetch("workqueue_depth", "instance"),
              promFetch("process_cpu_seconds_total", "instance"),
              promFetch("process_resident_memory_bytes", "instance"),
              promFetch("apiserver_request_total", "instance"),
            ]);
          if (pRC.length > 0 || pRV.length > 0 || pST.length > 0) {
            return {
              healthStatus: healthStatus || 1,
              requestsByCode: pRC,
              requestsByVerb: pRV,
              latencyByVerb: pLV,
              latencyByInstance: pLI,
              errorsByInstance: pEI,
              errorsByVerb: pEV,
              workQueue: pWQ,
              cpuUsage: pCPU,
              memoryUsage: pMEM,
              requestsStacked: pST,
              totalRequestsPerSec: 0,
              avgLatencyMs: 0,
              errorRatePercent: 0,
              instanceCount: new Set(pST.map((s) => s.name)).size,
            };
          }
        } catch {
          // prometheus_metrics MV not available — continue with empty
        }
      }

      return {
        healthStatus,
        requestsByCode,
        requestsByVerb,
        latencyByVerb,
        latencyByInstance,
        errorsByInstance,
        errorsByVerb,
        workQueue,
        cpuUsage,
        memoryUsage,
        requestsStacked,
        totalRequestsPerSec: Math.round(Number(snap?.avg_rps ?? 0) * 100) / 100,
        avgLatencyMs: Math.round(Number(latSnap?.avg_lat ?? 0) * 100) / 100,
        errorRatePercent: Math.round(Number(errSnap?.avg_err ?? 0) * 100) / 100,
        instanceCount: instanceSet.size,
      };
    } catch (err) {
      this.logger.warn(`GetApiServerMetrics ClickHouse query failed: ${err}`);
      return empty;
    }
  }
}
