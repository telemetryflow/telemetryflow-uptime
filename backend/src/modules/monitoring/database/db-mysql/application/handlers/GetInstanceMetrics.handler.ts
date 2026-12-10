import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { GetInstanceMetricsQuery } from '../queries/GetInstanceMetrics.query';
import { MySQLMetricsService } from '../services/MySQLMetrics.service';
import { MetricsCache, getModuleCache } from '../../../shared/MetricsCache';

@QueryHandler(GetInstanceMetricsQuery)
export class GetInstanceMetricsHandler implements IQueryHandler<GetInstanceMetricsQuery> {
  private readonly cache = getModuleCache('db-mysql');

  constructor(private readonly metricsService: MySQLMetricsService) {}

  async execute(query: GetInstanceMetricsQuery) {
    const cacheKey = MetricsCache.buildKey({
      organizationId: query.organizationId,
      o: query.organizationId,
      i: query.instanceId,
      m: query.metricNames,
      f: query.from,
      t: query.to,
      s: query.step,
      tz: query.timezone,
    });

    const cached = this.cache.get<any>(cacheKey);
    if (cached) return cached;

    const result = await this.metricsService.getMetrics(
      query.organizationId, query.instanceId, query.metricNames, query.from, query.to, query.step, query.timezone,
    );

    this.cache.set(cacheKey, result);
    return result;
  }
}
