import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetQueryCacheMetricsQuery } from '../queries/GetQueryCacheMetrics.query';
import { MariaDBMetricsService } from '../services/MariaDBMetrics.service';

@QueryHandler(GetQueryCacheMetricsQuery)
export class GetQueryCacheMetricsHandler implements IQueryHandler<GetQueryCacheMetricsQuery> {
  constructor(private readonly mariaDBMetricsService: MariaDBMetricsService) {}

  async execute(query: GetQueryCacheMetricsQuery) {
    const { instanceId, organizationId, from, to } = query;
    return this.mariaDBMetricsService.getQueryCacheMetrics(
      instanceId,
      organizationId,
      from,
      to,
      60, // Default 60-second step
    );
  }
}
