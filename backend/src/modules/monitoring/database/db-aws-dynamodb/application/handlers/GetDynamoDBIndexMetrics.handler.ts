import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetDynamoDBIndexMetricsQuery } from '../queries/GetDynamoDBIndexMetrics.query';
import { DYNAMODB_TABLE_REPOSITORY, IDynamoDBTableRepository } from '../../domain/repositories/IDynamoDBTableRepository';
import { DYNAMODB_METRICS_REPOSITORY, IDynamoDBMetricsRepository } from '../../domain/repositories/IDynamoDBMetricsRepository';

@QueryHandler(GetDynamoDBIndexMetricsQuery)
export class GetDynamoDBIndexMetricsHandler implements IQueryHandler<GetDynamoDBIndexMetricsQuery> {
  constructor(
    @Inject(DYNAMODB_TABLE_REPOSITORY) private readonly tableRepo: IDynamoDBTableRepository,
    @Inject(DYNAMODB_METRICS_REPOSITORY) private readonly metricsRepo: IDynamoDBMetricsRepository,
  ) {}

  async execute(query: GetDynamoDBIndexMetricsQuery): Promise<any> {
    const table = await this.tableRepo.findById(query.tableId, query.organizationId);
    if (!table) throw new NotFoundException(`DynamoDB table '${query.tableId}' not found`);

    const indexes = query.indexName
      ? table.gsiConfig.filter((gsi: any) => gsi.IndexName === query.indexName)
      : table.gsiConfig;

    const startTime = query.startTime ?? new Date(Date.now() - 3600000);
    const endTime = query.endTime ?? new Date();

    const indexMetrics = await Promise.all(
      indexes.map(async (idx: any) => {
        const metrics = await this.metricsRepo.getTimeSeries({
          organizationId: query.organizationId,
          tableName: table.name,
          metricNames: ['db.dynamodb.consumed_read_capacity_units', 'db.dynamodb.consumed_write_capacity_units', 'db.dynamodb.read_throttle_events', 'db.dynamodb.write_throttle_events'],
          startTime,
          endTime,
          rollup: '1m',
        });
        return { indexName: idx.IndexName, status: idx.IndexStatus ?? 'ACTIVE', metrics };
      }),
    );

    return { table: table.name, indexes: indexMetrics };
  }
}
