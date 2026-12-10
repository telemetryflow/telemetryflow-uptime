import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { GetInstanceStatsQuery } from '../queries/GetInstanceStats.query';
import { MySQLMetricsService } from '../services/MySQLMetrics.service';

@QueryHandler(GetInstanceStatsQuery)
export class GetInstanceStatsHandler implements IQueryHandler<GetInstanceStatsQuery> {
  constructor(private readonly metricsService: MySQLMetricsService) {}

  async execute(query: GetInstanceStatsQuery) {
    return this.metricsService.getAggregateStats(query.organizationId);
  }
}
