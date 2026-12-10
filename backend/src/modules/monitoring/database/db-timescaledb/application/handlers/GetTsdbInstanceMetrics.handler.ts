import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { GetTsdbInstanceMetricsQuery } from "../queries/GetTsdbInstanceMetrics.query";
import { TsdbMetricsRepository } from "../../infrastructure/persistence/repositories/TsdbMetricsRepository";
import { MetricsCache, getModuleCache } from "../../../shared/MetricsCache";

@QueryHandler(GetTsdbInstanceMetricsQuery)
export class GetTsdbInstanceMetricsHandler implements IQueryHandler<GetTsdbInstanceMetricsQuery> {
  private readonly cache = getModuleCache('db-timescaledb');

  constructor(private readonly metricsRepo: TsdbMetricsRepository) {}

  async execute(query: GetTsdbInstanceMetricsQuery): Promise<any> {
    const cacheKey = MetricsCache.buildKey({
      organizationId: query.organizationId,
      i: query.instanceId, m: query.metricNames, f: query.from?.getTime(), t: query.to?.getTime(),
    });
    const cached = this.cache.get<any>(cacheKey);
    if (cached) return cached;

    const dataPoints = await this.metricsRepo.queryMetrics({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      metricNames: query.metricNames,
      from: query.from,
      to: query.to,
      table: "db_timescaledb_metrics",
    });

    const seriesMap = new Map<string, any[]>();
    for (const dp of dataPoints) {
      if (!seriesMap.has(dp.metricName)) seriesMap.set(dp.metricName, []);
      seriesMap.get(dp.metricName)!.push({
        timestamp: dp.timestamp,
        avg: dp.avgValue,
        min: dp.minValue,
        max: dp.maxValue,
      });
    }

    const series = Array.from(seriesMap.entries()).map(([name, data]) => ({
      metric_name: name,
      data,
    }));

    const result = {
      instance_id: query.instanceId,
      from: query.from.toISOString(),
      to: query.to.toISOString(),
      step: `${query.step}s`,
      series,
    };

    this.cache.set(cacheKey, result);
    return result;
  }
}
