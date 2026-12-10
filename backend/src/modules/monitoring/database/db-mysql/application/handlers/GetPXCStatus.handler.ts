import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetPXCStatusQuery } from '../queries/GetPXCStatus.query';
import { PerconaMetricsService } from '../services/PerconaMetrics.service';

@QueryHandler(GetPXCStatusQuery)
export class GetPXCStatusHandler implements IQueryHandler<GetPXCStatusQuery> {
  constructor(private readonly perconaMetricsService: PerconaMetricsService) {}

  async execute(query: GetPXCStatusQuery) {
    const { instanceId, organizationId, from, to } = query;
    return this.perconaMetricsService.getPXCStatus(instanceId, organizationId, from, to, 60);
  }
}
