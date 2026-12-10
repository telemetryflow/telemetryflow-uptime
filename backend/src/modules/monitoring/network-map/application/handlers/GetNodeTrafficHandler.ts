import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Injectable, Logger } from "@nestjs/common";
import { GetNodeTrafficQuery } from "../queries/GetNodeTrafficQuery";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";

export interface NodeTrafficResponse {
  nodeId: string;
  timeRange: { from: Date; to: Date };
  series: {
    timestamp: string;
    networkIn: number;
    networkOut: number;
    cpuUsage: number;
    memoryUsage: number;
    activeConnections: number;
    requestRate: number;
    errorRate: number;
  }[];
  summary: {
    avgCpuUsage: number;
    avgMemoryUsage: number;
    totalNetworkIn: number;
    totalNetworkOut: number;
    avgActiveConnections: number;
    avgRequestRate: number;
    avgErrorRate: number;
    sampleCount: number;
  };
}

@Injectable()
@QueryHandler(GetNodeTrafficQuery)
export class GetNodeTrafficHandler implements IQueryHandler<GetNodeTrafficQuery> {
  private readonly logger = new Logger(GetNodeTrafficHandler.name);
  private readonly cache = getModuleCache("network-map");

  constructor(private readonly clickHouseService: ClickHouseService) {}

  async execute(query: GetNodeTrafficQuery): Promise<NodeTrafficResponse> {
    const now = new Date();
    const from = query.from ?? new Date(now.getTime() - 60 * 60 * 1000); // default 1h
    const to = query.to ?? now;

    const cacheKey = MetricsCache.buildKey({
      op: "GetNodeTraffic",
      nodeId: query.nodeId,
      organizationId: query.organizationId,
      from: from.toISOString(),
      to: to.toISOString(),
    });
    const cached = this.cache.get<NodeTrafficResponse>(cacheKey);
    if (cached) return cached;

    const db = this.clickHouseService.getDatabase();
    const trafficTable = `${db}.network_map_traffic`;

    const sql = `
      SELECT
        toString(timestamp)      AS timestamp,
        toFloat64(network_in)    AS networkIn,
        toFloat64(network_out)   AS networkOut,
        toFloat32(cpu_usage)     AS cpuUsage,
        toFloat32(memory_usage)  AS memoryUsage,
        toUInt32(active_connections) AS activeConnections,
        toFloat32(request_rate)  AS requestRate,
        toFloat32(error_rate)    AS errorRate
      FROM ${trafficTable}
      WHERE
        node_id = {nodeId:UUID}
        AND organization_id = {orgId:String}
        AND timestamp >= {from:DateTime64(3)}
        AND timestamp <= {to:DateTime64(3)}
      ORDER BY timestamp ASC
      LIMIT 1000
    `;

    const summarySQL = `
      SELECT
        avg(cpu_usage)           AS avgCpuUsage,
        avg(memory_usage)        AS avgMemoryUsage,
        sum(network_in)          AS totalNetworkIn,
        sum(network_out)         AS totalNetworkOut,
        avg(active_connections)  AS avgActiveConnections,
        avg(request_rate)        AS avgRequestRate,
        avg(error_rate)          AS avgErrorRate,
        count()                  AS sampleCount
      FROM ${trafficTable}
      WHERE
        node_id = {nodeId:UUID}
        AND organization_id = {orgId:String}
        AND timestamp >= {from:DateTime64(3)}
        AND timestamp <= {to:DateTime64(3)}
    `;

    const params: Record<string, string> = {
      nodeId: query.nodeId,
      orgId: query.organizationId,
      from: from.toISOString().replace("T", " ").replace("Z", ""),
      to: to.toISOString().replace("T", " ").replace("Z", ""),
    };

    try {
      const [seriesResult, summaryResult] = await Promise.all([
        this.clickHouseService.getClient().query({
          query: sql,
          query_params: params,
          format: "JSONEachRow",
        }),
        this.clickHouseService.getClient().query({
          query: summarySQL,
          query_params: params,
          format: "JSONEachRow",
        }),
      ]);

      const series: any[] = await seriesResult.json();
      const summaryRows: any[] = await summaryResult.json();
      const s = summaryRows[0] ?? {};

      const result: NodeTrafficResponse = {
        nodeId: query.nodeId,
        timeRange: { from, to },
        series: series.map((r) => ({
          timestamp: r.timestamp,
          networkIn: Number(r.networkIn) || 0,
          networkOut: Number(r.networkOut) || 0,
          cpuUsage: parseFloat(r.cpuUsage) || 0,
          memoryUsage: parseFloat(r.memoryUsage) || 0,
          activeConnections: Number(r.activeConnections) || 0,
          requestRate: parseFloat(r.requestRate) || 0,
          errorRate: parseFloat(r.errorRate) || 0,
        })),
        summary: {
          avgCpuUsage: parseFloat(s.avgCpuUsage) || 0,
          avgMemoryUsage: parseFloat(s.avgMemoryUsage) || 0,
          totalNetworkIn: Number(s.totalNetworkIn) || 0,
          totalNetworkOut: Number(s.totalNetworkOut) || 0,
          avgActiveConnections: parseFloat(s.avgActiveConnections) || 0,
          avgRequestRate: parseFloat(s.avgRequestRate) || 0,
          avgErrorRate: parseFloat(s.avgErrorRate) || 0,
          sampleCount: Number(s.sampleCount) || 0,
        },
      };
      this.cache.set(cacheKey, result);
      return result;
    } catch (err) {
      this.logger.error(`GetNodeTrafficHandler error: ${err?.message}`, err?.stack);
      return {
        nodeId: query.nodeId,
        timeRange: { from, to },
        series: [],
        summary: {
          avgCpuUsage: 0, avgMemoryUsage: 0, totalNetworkIn: 0,
          totalNetworkOut: 0, avgActiveConnections: 0,
          avgRequestRate: 0, avgErrorRate: 0, sampleCount: 0,
        },
      };
    }
  }
}
