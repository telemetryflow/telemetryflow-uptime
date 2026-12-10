import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { GetInstanceMetricsSummaryQuery } from '../queries/GetInstanceMetricsSummary.query';
import { MySQLMetricsService } from '../services/MySQLMetrics.service';

@QueryHandler(GetInstanceMetricsSummaryQuery)
export class GetInstanceMetricsSummaryHandler implements IQueryHandler<GetInstanceMetricsSummaryQuery> {
  constructor(private readonly metricsService: MySQLMetricsService) {}

  async execute(query: GetInstanceMetricsSummaryQuery) {
    return this.metricsService.getMetricsSummary(query.organizationId, query.instanceId);
  }
}
