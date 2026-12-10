import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { GetReplicationStatusQuery } from '../queries/GetReplicationStatus.query';
import { MySQLMetricsRepository } from '../../infrastructure/persistence/repositories/MySQLMetricsRepository';

@QueryHandler(GetReplicationStatusQuery)
export class GetReplicationStatusHandler implements IQueryHandler<GetReplicationStatusQuery> {
  constructor(private readonly metricsRepo: MySQLMetricsRepository) {}

  async execute(query: GetReplicationStatusQuery) {
    const metrics = await this.metricsRepo.getLatestMetrics(query.organizationId, query.instanceId, [
      'db.mysql.replication.lag_seconds', 'db.mysql.replication.io_running', 'db.mysql.replication.sql_running',
      'db.mysql.replication.relay_log_space', 'db.mysql.replication.retried_transactions',
    ]);
    return { instanceId: query.instanceId, metrics };
  }
}
