import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetSpiderMetricsQuery } from '../queries/GetSpiderMetrics.query';
import { MariaDBMetricsService } from '../services/MariaDBMetrics.service';

@QueryHandler(GetSpiderMetricsQuery)
export class GetSpiderMetricsHandler implements IQueryHandler<GetSpiderMetricsQuery> {
  constructor(private readonly mariaDBMetricsService: MariaDBMetricsService) {}

  async execute(query: GetSpiderMetricsQuery) {
    const { instanceId, organizationId, from, to } = query;
    return this.mariaDBMetricsService.getSpiderMetrics(
      instanceId,
      organizationId,
      from,
      to,
      60, // Default 60-second step
    );
  }
}
