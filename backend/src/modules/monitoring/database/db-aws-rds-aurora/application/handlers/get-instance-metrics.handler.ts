import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetInstanceMetricsQuery } from "../queries/get-instance-metrics.query";
import { TypeormAuroraInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-instance.repository";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";
import { MetricsCache, getModuleCache } from "../../../shared/MetricsCache";

@QueryHandler(GetInstanceMetricsQuery)
export class GetInstanceMetricsHandler implements IQueryHandler<GetInstanceMetricsQuery> {
  private readonly cache = getModuleCache('db-aws-rds-aurora');

  constructor(
    private readonly instanceRepo: TypeormAuroraInstanceRepository,
    private readonly clusterRepo: TypeormAuroraClusterRepository,
    private readonly chService: AuroraClickHouseService,
  ) {}

  async execute(query: GetInstanceMetricsQuery) {
    const cacheKey = MetricsCache.buildKey({
      organizationId: query.organizationId,
      i: query.instanceId, m: query.metricNames, f: query.from?.getTime(), t: query.to?.getTime(), iv: query.interval,
    });
    const cached = this.cache.get<any>(cacheKey);
    if (cached) return cached;

    const instance = await this.instanceRepo.findById(query.instanceId);
    if (!instance || instance.organizationId !== query.organizationId) {
      return { series: [] };
    }

    const cluster = await this.clusterRepo.findById(instance.clusterTopologyId);
    if (!cluster) {
      return { series: [] };
    }

    const rows = await this.chService.queryMetrics({
      organizationId: query.organizationId,
      clusterIdentifier: cluster.clusterIdentifier,
      instanceIdentifier: instance.instanceIdentifier,
      metricNames: query.metricNames,
      from: query.from,
      to: query.to,
      interval: query.interval,
    });

    const seriesMap = new Map<string, Array<{ timestamp: string; avg: number; min: number; max: number }>>();
    for (const r of rows) {
      if (!seriesMap.has(r.metricName)) seriesMap.set(r.metricName, []);
      seriesMap.get(r.metricName)!.push({
        timestamp: r.timestamp,
        avg: r.avgValue,
        min: r.minValue,
        max: r.maxValue,
      });
    }

    const series = Array.from(seriesMap.entries()).map(([name, data]) => ({
      metric_name: name,
      data,
    }));

    const result = {
      instance_id: query.instanceId,
      instance_identifier: instance.instanceIdentifier,
      cluster_identifier: cluster.clusterIdentifier,
      from: query.from.toISOString(),
      to: query.to.toISOString(),
      interval: query.interval,
      series,
    };

    this.cache.set(cacheKey, result);
    return result;
  }
}
