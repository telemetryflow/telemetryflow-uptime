import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetXtraBackupMetricsQuery } from '../queries/GetXtraBackupMetrics.query';
import { PerconaMetricsService } from '../services/PerconaMetrics.service';

@QueryHandler(GetXtraBackupMetricsQuery)
export class GetXtraBackupMetricsHandler implements IQueryHandler<GetXtraBackupMetricsQuery> {
  constructor(private readonly perconaMetricsService: PerconaMetricsService) {}

  async execute(query: GetXtraBackupMetricsQuery) {
    const { instanceId, organizationId, from, to } = query;
    return this.perconaMetricsService.getXtraBackupMetrics(instanceId, organizationId, from, to, 60);
  }
}
