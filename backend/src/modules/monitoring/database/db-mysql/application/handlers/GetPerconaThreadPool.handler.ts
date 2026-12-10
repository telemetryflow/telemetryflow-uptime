import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetPerconaThreadPoolQuery } from '../queries/GetPerconaThreadPool.query';
import { PerconaMetricsService } from '../services/PerconaMetrics.service';

@QueryHandler(GetPerconaThreadPoolQuery)
export class GetPerconaThreadPoolHandler implements IQueryHandler<GetPerconaThreadPoolQuery> {
  constructor(private readonly perconaMetricsService: PerconaMetricsService) {}

  async execute(query: GetPerconaThreadPoolQuery) {
    const { instanceId, organizationId, from, to } = query;
    return this.perconaMetricsService.getThreadPoolMetrics(instanceId, organizationId, from, to, 60);
  }
}
