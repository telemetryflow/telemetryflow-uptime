import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { GetPVMetricsQuery } from "../queries/GetPVMetrics.query";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";
import type { TimeSeriesPoint } from "./GetApiServerMetrics.handler";
import { CHART_COLORS as COLORS } from "@/shared/utils/chart-colors";

export interface PVMetricsResponse {
  capacityUsage: TimeSeriesPoint[];
  inodesUsed: TimeSeriesPoint[];
  availableBytes: TimeSeriesPoint[];
  // Stat card values
  latestUsedBytes: number;
  latestCapacityBytes: number;
  usagePercent: number;
  latestInodesUsed: number;
  latestInodes: number;
}

function getStepSql(interval: string): string {
  switch (interval) {
    case "5m":
    case "15m":
    case "30m":
      return "1 MINUTE";
    case "3h":
      return "5 MINUTE";
    case "6h":
      return "10 MINUTE";
    case "12h":
      return "20 MINUTE";
    case "24h":
      return "1 HOUR";
    case "7d":
      return "6 HOUR";
    case "30d":
      return "1 DAY";
    default:
      return "1 MINUTE";
  }
}

function getIntervalSql(interval: string): string {
  switch (interval) {
    case "5m":
      return "5 MINUTE";
    case "15m":
      return "15 MINUTE";
    case "30m":
      return "30 MINUTE";
    case "3h":
      return "3 HOUR";
    case "6h":
      return "6 HOUR";
    case "12h":
      return "12 HOUR";
    case "24h":
      return "24 HOUR";
    case "7d":
      return "7 DAY";
    case "30d":
      return "30 DAY";
    default:
      return "1 HOUR";
  }
}

function buildSeries(
  rows: Array<{ ts_ms: string | number; avg_val: string | number }>,
  name: string,
  colorIndex: number,
): TimeSeriesPoint[] {
  if (rows.length === 0) return [];
  return [
    {
      name,
      data: rows.map((r) => [
        Number(r.ts_ms),
        Math.round(Number(r.avg_val) * 10000) / 10000,
      ]),
      color: COLORS[colorIndex % COLORS.length],
    },
  ];
}

const EMPTY: PVMetricsResponse = {
  capacityUsage: [],
  inodesUsed: [],
  availableBytes: [],
  latestUsedBytes: 0,
  latestCapacityBytes: 0,
  usagePercent: 0,
  latestInodesUsed: 0,
  latestInodes: 0,
};

@QueryHandler(GetPVMetricsQuery)
export class GetPVMetricsHandler implements IQueryHandler<GetPVMetricsQuery> {
  private readonly logger = new Logger(GetPVMetricsHandler.name);
  private readonly cache = getModuleCache("kubernetes");

  constructor(private readonly clickhouse: ClickHouseService) {}

  async execute(query: GetPVMetricsQuery): Promise<PVMetricsResponse> {
    const cacheKey = MetricsCache.buildKey({
      org: query.organizationId,
      cluster: query.clusterId,
      pv: query.pvName,
      interval: query.interval,
    });
    const cached = this.cache.get<PVMetricsResponse>(cacheKey);
    if (cached !== undefined) return cached;

    const result = await this.executeUncached(query);
    this.cache.set(cacheKey, result);
    return result;
  }

  private async executeUncached(
    query: GetPVMetricsQuery,
  ): Promise<PVMetricsResponse> {
    const rawDb = this.clickhouse.qualifyTable("kubernetes_metrics");
    const stepSql = getStepSql(query.interval);
    const intervalSql = getIntervalSql(query.interval);

    try {
      // Helper to fetch a single PV metric time series
      const fetchSeries = async (
        metricName: string,
      ): Promise<Array<{ ts_ms: string | number; avg_val: string | number }>> => {
        const res = await this.clickhouse.getClient().query({
          query: `
            SELECT
              toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL ${stepSql})) * 1000 AS ts_ms,
              avg(value) AS avg_val
            FROM ${rawDb}
            WHERE metric_name = '${metricName}'
              AND resource_type = 'pv'
              AND resource_name = {pvName:String}
              AND cluster_id IN (
                SELECT cluster_id FROM ${rawDb}
                WHERE organization_id = {orgId:String}
                  AND timestamp >= now64(3) - INTERVAL ${intervalSql}
                LIMIT 1
              )
              AND timestamp >= now64(3) - INTERVAL ${intervalSql}
            GROUP BY ts_ms
            ORDER BY ts_ms ASC`,
          format: "JSONEachRow",
          query_params: {
            pvName: query.pvName,
            orgId: query.organizationId,
          },
        });
        return (await res.json()) as any[];
      };

      // Fetch all metrics in parallel
      const [usedRows, inodesUsedRows, availableRows] = await Promise.all([
        fetchSeries("k8s.pv.used_bytes"),
        fetchSeries("k8s.pv.inodes_used"),
        fetchSeries("k8s.pv.available_bytes"),
      ]);

      // Latest snapshot for stat cards
      const snapRes = await this.clickhouse.getClient().query({
        query: `
          SELECT metric_name, avg(value) AS avg_val
          FROM ${rawDb}
          WHERE resource_type = 'pv'
            AND resource_name = {pvName:String}
            AND organization_id = {orgId:String}
            AND metric_name IN ('k8s.pv.used_bytes', 'k8s.pv.capacity_bytes', 'k8s.pv.inodes_used', 'k8s.pv.inodes')
            AND timestamp >= now64(3) - INTERVAL 5 MINUTE
          GROUP BY metric_name`,
        format: "JSONEachRow",
        query_params: { pvName: query.pvName, orgId: query.organizationId },
      });
      const snapRows = (await snapRes.json()) as Array<{
        metric_name: string;
        avg_val: string | number;
      }>;
      const snapMap: Record<string, number> = {};
      for (const row of snapRows) {
        snapMap[row.metric_name] = Number(row.avg_val);
      }

      const usedBytes = snapMap["k8s.pv.used_bytes"] ?? 0;
      const capacityBytes = snapMap["k8s.pv.capacity_bytes"] ?? 0;

      return {
        capacityUsage: buildSeries(usedRows, "Used Bytes", 0),
        inodesUsed: buildSeries(inodesUsedRows, "Inodes Used", 2),
        availableBytes: buildSeries(availableRows, "Available", 3),
        latestUsedBytes: Math.round(usedBytes),
        latestCapacityBytes: Math.round(capacityBytes),
        usagePercent:
          capacityBytes > 0
            ? Math.round((usedBytes / capacityBytes) * 10000) / 100
            : 0,
        latestInodesUsed: Math.round(snapMap["k8s.pv.inodes_used"] ?? 0),
        latestInodes: Math.round(snapMap["k8s.pv.inodes"] ?? 0),
      };
    } catch (err) {
      this.logger.warn(`GetPVMetrics ClickHouse query failed: ${err}`);
      return { ...EMPTY };
    }
  }
}
