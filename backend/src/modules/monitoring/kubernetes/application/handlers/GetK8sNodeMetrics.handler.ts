import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { GetK8sNodeMetricsQuery } from "../queries/GetK8sNodeMetrics.query";
import {
  INodeRepository,
  NODE_REPOSITORY,
  IClusterRepository,
  CLUSTER_REPOSITORY,
} from "../../domain/repositories";
import { ClusterId } from "../../domain/value-objects";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";

interface TimeSeriesPoint {
  name: string;
  data: Array<[number, number]>;
  color?: string;
}

export interface NodeMetricsResponse {
  cpuByNode: TimeSeriesPoint[];
  memoryByNode: TimeSeriesPoint[];
  diskByNode: TimeSeriesPoint[];
  networkByNode: TimeSeriesPoint[];
}

import { CHART_COLORS as COLORS } from "@/shared/utils/chart-colors";

function parseCpuCores(raw: string | undefined): number {
  if (!raw) return 0;
  if (raw.endsWith("m")) return parseInt(raw, 10) / 1000;
  if (raw.endsWith("n")) return parseInt(raw, 10) / 1_000_000_000;
  return parseFloat(raw) || 0;
}

function parseMemoryBytes(raw: string | undefined): number {
  if (!raw) return 0;
  if (raw.endsWith("Ki")) return parseInt(raw, 10) * 1024;
  if (raw.endsWith("Mi")) return parseInt(raw, 10) * 1024 ** 2;
  if (raw.endsWith("Gi")) return parseInt(raw, 10) * 1024 ** 3;
  if (raw.endsWith("Ti")) return parseInt(raw, 10) * 1024 ** 4;
  if (raw.endsWith("k") || raw.endsWith("K")) return parseInt(raw, 10) * 1000;
  if (raw.endsWith("M")) return parseInt(raw, 10) * 1000 ** 2;
  if (raw.endsWith("G")) return parseInt(raw, 10) * 1000 ** 3;
  return parseInt(raw, 10) || 0;
}

interface MvConfig {
  mv: string;
  timeCol: string;
  intervalSql: string;
  stepSql: string;
}

function getMvConfig(interval: string): MvConfig {
  switch (interval) {
    case "5m":
      return { mv: "kubernetes_metrics_1m", timeCol: "one_minute", intervalSql: "5 MINUTE", stepSql: "1 MINUTE" };
    case "15m":
      return { mv: "kubernetes_metrics_1m", timeCol: "one_minute", intervalSql: "15 MINUTE", stepSql: "1 MINUTE" };
    case "30m":
      return { mv: "kubernetes_metrics_1m", timeCol: "one_minute", intervalSql: "30 MINUTE", stepSql: "1 MINUTE" };
    case "3h":
      return { mv: "kubernetes_metrics_1m", timeCol: "one_minute", intervalSql: "3 HOUR", stepSql: "5 MINUTE" };
    case "6h":
      return { mv: "kubernetes_metrics_1h", timeCol: "hour", intervalSql: "6 HOUR", stepSql: "10 MINUTE" };
    case "12h":
      return { mv: "kubernetes_metrics_1h", timeCol: "hour", intervalSql: "12 HOUR", stepSql: "20 MINUTE" };
    case "24h":
      return { mv: "kubernetes_metrics_6h", timeCol: "six_hours", intervalSql: "24 HOUR", stepSql: "1 HOUR" };
    case "2d":
      return { mv: "kubernetes_metrics_1d", timeCol: "day", intervalSql: "2 DAY", stepSql: "2 HOUR" };
    case "7d":
      return { mv: "kubernetes_metrics_1d", timeCol: "day", intervalSql: "7 DAY", stepSql: "6 HOUR" };
    case "14d":
      return { mv: "kubernetes_metrics_1d", timeCol: "day", intervalSql: "14 DAY", stepSql: "12 HOUR" };
    case "30d":
      return { mv: "kubernetes_metrics_1d", timeCol: "day", intervalSql: "30 DAY", stepSql: "1 DAY" };
    case "90d":
      return { mv: "kubernetes_metrics_1d", timeCol: "day", intervalSql: "90 DAY", stepSql: "3 DAY" };
    default:
      return { mv: "kubernetes_metrics_1m", timeCol: "one_minute", intervalSql: "1 HOUR", stepSql: "1 MINUTE" };
  }
}

@QueryHandler(GetK8sNodeMetricsQuery)
export class GetK8sNodeMetricsHandler implements IQueryHandler<GetK8sNodeMetricsQuery> {
  private readonly logger = new Logger(GetK8sNodeMetricsHandler.name);
  private readonly cache = getModuleCache("kubernetes");

  constructor(
    @Inject(NODE_REPOSITORY)
    private readonly nodeRepository: INodeRepository,
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepository: IClusterRepository,
    private readonly clickhouse: ClickHouseService,
  ) {}

  async execute(query: GetK8sNodeMetricsQuery): Promise<NodeMetricsResponse> {
    const cacheKey = MetricsCache.buildKey({
      cluster: query.clusterId,
      org: query.organizationId,
      interval: query.interval,
    });
    const cached = this.cache.get<NodeMetricsResponse>(cacheKey);
    if (cached !== undefined) return cached;

    const result = await this.executeUncached(query);
    this.cache.set(cacheKey, result);
    return result;
  }

  private async executeUncached(
    query: GetK8sNodeMetricsQuery,
  ): Promise<NodeMetricsResponse> {
    const { clusterId, interval } = query;
    const { mv, timeCol, intervalSql, stepSql } = getMvConfig(interval);

    // Tenant isolation: ignore clusters that do not belong to the caller's org
    // (otherwise the cluster_id-scoped ClickHouse queries below leak cross-org).
    const cluster = await this.clusterRepository.findById(
      ClusterId.fromString(clusterId),
    );
    if (!cluster || cluster.getOrganizationId() !== query.organizationId) {
      return {
        cpuByNode: [],
        memoryByNode: [],
        diskByNode: [],
        networkByNode: [],
      };
    }

    // Build per-node capacity maps from PostgreSQL
    const nodes = await this.nodeRepository.findByClusterId(clusterId);
    if (nodes.length === 0) {
      return {
        cpuByNode: [],
        memoryByNode: [],
        diskByNode: [],
        networkByNode: [],
      };
    }

    const cpuCapMap: Record<string, number> = {};
    const memCapMap: Record<string, number> = {};
    for (const node of nodes) {
      const cpuCores = parseCpuCores(node.getCpuCapacity());
      const memBytes = parseMemoryBytes(node.getMemoryCapacity());
      if (cpuCores > 0) cpuCapMap[node.getName()] = cpuCores;
      if (memBytes > 0) memCapMap[node.getName()] = memBytes;
    }

    try {
      const mvTable = this.clickhouse.qualifyTable(mv);
      const rawTable = this.clickhouse.qualifyTable("kubernetes_metrics");

      // MV health check: fallback to raw table when MV has insufficient data.
      // cluster_id is bound as a parameter (never string-interpolated) so a
      // crafted clusterId can never alter the query shape.
      const mvCheck = await this.clickhouse.getClient().query({
        query: `SELECT count() AS c FROM ${mvTable} WHERE ${timeCol} >= now64(3) - INTERVAL ${intervalSql} AND cluster_id = {clusterId:String} AND organization_id = {organizationId:String} LIMIT 1`,
        query_params: { clusterId, organizationId: query.organizationId },
        format: "JSONEachRow",
      });
      const mvCount = Number(((await mvCheck.json()) as Array<{ c: number }>)[0]?.c ?? 0);
      const useRaw = mvCount < 3;
      const srcDb = useRaw ? rawTable : mvTable;
      const tsExpr = useRaw
        ? `toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL ${stepSql})) * 1000`
        : `toUnixTimestamp(${timeCol}) * 1000`;
      const tsWhere = useRaw
        ? `timestamp >= now64(3) - INTERVAL ${intervalSql}`
        : `${timeCol} >= now64(3) - INTERVAL ${intervalSql}`;
      const avgFn = useRaw ? "avg(value)" : "avgMerge(avg_value)";

      if (useRaw) {
        this.logger.warn(`MV ${mv} has only ${mvCount} rows — falling back to raw table`);
      }

      const result = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                              AS node_name,
            metric_name,
            ${tsExpr}                                  AS ts_ms,
            ${avgFn}                                   AS avg_val
          FROM ${srcDb}
          WHERE cluster_id = {clusterId:String}
            AND organization_id = {organizationId:String}
            AND metric_name IN (
              'k8s.node.cpu.usage',
              'k8s.node.memory.usage',
              'k8s.node.filesystem.usage',
              'k8s.node.network.io'
            )
            AND resource_type = 'node'
            AND ${tsWhere}
          GROUP BY node_name, metric_name, ts_ms
          ORDER BY node_name, metric_name, ts_ms ASC
        `,
        query_params: { clusterId, organizationId: query.organizationId },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        node_name: string;
        metric_name: string;
        ts_ms: string | number;
        avg_val: string | number;
      }>;

      // Group: metric_name → node_name → time points
      const grp: Record<string, Record<string, Array<[number, number]>>> = {};
      for (const row of rows) {
        const m = row.metric_name;
        const n = row.node_name;
        if (!grp[m]) grp[m] = {};
        if (!grp[m][n]) grp[m][n] = [];
        grp[m][n].push([Number(row.ts_ms), Number(row.avg_val)]);
      }

      const buildSeries = (
        metricName: string,
        transform: (val: number, nodeName: string) => number,
      ): TimeSeriesPoint[] =>
        Object.entries(grp[metricName] ?? {}).map(([name, pts], i) => ({
          name,
          data: pts.map(
            ([ts, v]) =>
              [ts, Math.round(transform(v, name) * 100) / 100] as [
                number,
                number,
              ],
          ),
          color: COLORS[i % COLORS.length],
        }));

      return {
        // CPU: cores → percentage of node capacity
        cpuByNode: buildSeries("k8s.node.cpu.usage", (val, n) => {
          const cap = cpuCapMap[n] || 1;
          return (val / cap) * 100;
        }),
        // Memory: bytes → percentage of node capacity
        memoryByNode: buildSeries("k8s.node.memory.usage", (val, n) => {
          const cap = memCapMap[n] || 1;
          return (val / cap) * 100;
        }),
        // Disk: bytes → GiB (absolute, no capacity available via OTEL yet)
        diskByNode: buildSeries(
          "k8s.node.filesystem.usage",
          (val) => val / 1024 ** 3,
        ),
        // Network: bytes/s → Mbps
        networkByNode: buildSeries(
          "k8s.node.network.io",
          (val) => val / 1024 ** 2,
        ),
      };
    } catch (err) {
      this.logger.warn(`GetK8sNodeMetrics ClickHouse query failed: ${err}`);
      return {
        cpuByNode: [],
        memoryByNode: [],
        diskByNode: [],
        networkByNode: [],
      };
    }
  }
}
