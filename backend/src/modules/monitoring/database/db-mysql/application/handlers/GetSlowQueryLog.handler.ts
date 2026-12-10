import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { GetSlowQueryLogQuery } from '../queries/GetSlowQueryLog.query';
import { MySQLMetricsRepository } from '../../infrastructure/persistence/repositories/MySQLMetricsRepository';

@QueryHandler(GetSlowQueryLogQuery)
export class GetSlowQueryLogHandler implements IQueryHandler<GetSlowQueryLogQuery> {
  constructor(private readonly metricsRepo: MySQLMetricsRepository) {}

  async execute(query: GetSlowQueryLogQuery) {
    return this.metricsRepo.getSlowQueries(query.organizationId, query.instanceId, query.from, query.to, query.threshold);
  }
}
