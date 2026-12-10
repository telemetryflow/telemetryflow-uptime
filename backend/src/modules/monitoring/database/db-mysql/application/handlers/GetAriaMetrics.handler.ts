import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetAriaMetricsQuery } from '../queries/GetAriaMetrics.query';
import { MariaDBMetricsService } from '../services/MariaDBMetrics.service';

@QueryHandler(GetAriaMetricsQuery)
export class GetAriaMetricsHandler implements IQueryHandler<GetAriaMetricsQuery> {
  constructor(private readonly mariaDBMetricsService: MariaDBMetricsService) {}

  async execute(query: GetAriaMetricsQuery) {
    const { instanceId, organizationId, from, to } = query;
    return this.mariaDBMetricsService.getAriaMetrics(
      instanceId,
      organizationId,
      from,
      to,
      60, // Default 60-second step
    );
  }
}
