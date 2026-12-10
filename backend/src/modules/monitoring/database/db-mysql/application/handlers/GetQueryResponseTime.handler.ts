import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetQueryResponseTimeQuery } from '../queries/GetQueryResponseTime.query';
import { PerconaMetricsService } from '../services/PerconaMetrics.service';

@QueryHandler(GetQueryResponseTimeQuery)
export class GetQueryResponseTimeHandler implements IQueryHandler<GetQueryResponseTimeQuery> {
  constructor(private readonly perconaMetricsService: PerconaMetricsService) {}

  async execute(query: GetQueryResponseTimeQuery) {
    const { instanceId, organizationId, from, to } = query;
    return this.perconaMetricsService.getQueryResponseTime(instanceId, organizationId, from, to, 60);
  }
}
