import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetColumnStoreMetricsQuery } from '../queries/GetColumnStoreMetrics.query';
import { MariaDBMetricsService } from '../services/MariaDBMetrics.service';

@QueryHandler(GetColumnStoreMetricsQuery)
export class GetColumnStoreMetricsHandler implements IQueryHandler<GetColumnStoreMetricsQuery> {
  constructor(private readonly mariaDBMetricsService: MariaDBMetricsService) {}

  async execute(query: GetColumnStoreMetricsQuery) {
    const { instanceId, organizationId, from, to } = query;
    return this.mariaDBMetricsService.getColumnStoreMetrics(
      instanceId,
      organizationId,
      from,
      to,
      60, // Default 60-second step
    );
  }
}
