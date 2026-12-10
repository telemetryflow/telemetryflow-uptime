import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetAuroraMetricsQuery } from "../queries/get-aurora-metrics.query";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";

@QueryHandler(GetAuroraMetricsQuery)
export class GetAuroraMetricsHandler implements IQueryHandler<GetAuroraMetricsQuery> {
  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
    private readonly chService: AuroraClickHouseService,
  ) {}

  async execute(query: GetAuroraMetricsQuery) {
    const cluster = await this.clusterRepo.findById(query.clusterId);
    if (!cluster || cluster.organizationId !== query.organizationId) {
      return { series: [] };
    }

    const rows = await this.chService.queryMetrics({
      organizationId: query.organizationId,
      clusterIdentifier: cluster.clusterIdentifier,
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

    return {
      cluster_id: query.clusterId,
      cluster_identifier: cluster.clusterIdentifier,
      from: query.from.toISOString(),
      to: query.to.toISOString(),
      interval: query.interval,
      series,
    };
  }
}
