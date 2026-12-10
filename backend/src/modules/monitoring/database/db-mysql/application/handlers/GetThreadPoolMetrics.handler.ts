import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetThreadPoolMetricsQuery } from '../queries/GetThreadPoolMetrics.query';
import { MariaDBMetricsService } from '../services/MariaDBMetrics.service';

@QueryHandler(GetThreadPoolMetricsQuery)
export class GetThreadPoolMetricsHandler implements IQueryHandler<GetThreadPoolMetricsQuery> {
  constructor(private readonly mariaDBMetricsService: MariaDBMetricsService) {}

  async execute(query: GetThreadPoolMetricsQuery) {
    const { instanceId, organizationId, from, to } = query;
    return this.mariaDBMetricsService.getThreadPoolMetrics(
      instanceId,
      organizationId,
      from,
      to,
      60, // Default 60-second step
    );
  }
}
