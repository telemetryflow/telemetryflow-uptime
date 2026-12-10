import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetAuditMetricsQuery } from '../queries/GetAuditMetrics.query';
import { PerconaMetricsService } from '../services/PerconaMetrics.service';

@QueryHandler(GetAuditMetricsQuery)
export class GetAuditMetricsHandler implements IQueryHandler<GetAuditMetricsQuery> {
  constructor(private readonly perconaMetricsService: PerconaMetricsService) {}

  async execute(query: GetAuditMetricsQuery) {
    const { instanceId, organizationId, from, to } = query;
    return this.perconaMetricsService.getAuditMetrics(instanceId, organizationId, from, to, 60);
  }
}
