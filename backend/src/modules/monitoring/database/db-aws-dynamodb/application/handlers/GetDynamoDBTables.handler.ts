import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetDynamoDBTablesQuery } from '../queries/GetDynamoDBTables.query';
import { DYNAMODB_TABLE_REPOSITORY, IDynamoDBTableRepository } from '../../domain/repositories/IDynamoDBTableRepository';
import { DYNAMODB_METRICS_REPOSITORY, IDynamoDBMetricsRepository } from '../../domain/repositories/IDynamoDBMetricsRepository';

@QueryHandler(GetDynamoDBTablesQuery)
export class GetDynamoDBTablesHandler implements IQueryHandler<GetDynamoDBTablesQuery> {
  constructor(
    @Inject(DYNAMODB_TABLE_REPOSITORY) private readonly tableRepo: IDynamoDBTableRepository,
    @Inject(DYNAMODB_METRICS_REPOSITORY) private readonly metricsRepo: IDynamoDBMetricsRepository,
  ) {}

  async execute(query: GetDynamoDBTablesQuery): Promise<{ items: any[]; total: number }> {
    const { items, total } = await this.tableRepo.findAll(query.organizationId, {
      region: query.region,
      instanceId: query.instanceId,
      billingMode: query.billingMode,
      page: query.page,
      pageSize: query.pageSize,
    });

    const enriched = await Promise.all(items.map(async (table) => {
      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - 24 * 3600000);
      const throttleMetrics = await this.metricsRepo.getTimeSeries({
        organizationId: query.organizationId,
        tableName: table.name,
        metricNames: ['db.dynamodb.read_throttle_events', 'db.dynamodb.write_throttle_events'],
        startTime,
        endTime,
        rollup: '1h',
      });
      const throttleCount24h = throttleMetrics.reduce((sum, m) => sum + m.value, 0);
      return { ...table, throttleCount24h };
    }));

    return { items: enriched, total };
  }
}
