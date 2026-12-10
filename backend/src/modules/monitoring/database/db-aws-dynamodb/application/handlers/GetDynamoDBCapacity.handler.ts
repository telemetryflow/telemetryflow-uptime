import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetDynamoDBCapacityQuery } from '../queries/GetDynamoDBCapacity.query';
import { DYNAMODB_TABLE_REPOSITORY, IDynamoDBTableRepository } from '../../domain/repositories/IDynamoDBTableRepository';
import { DYNAMODB_METRICS_REPOSITORY, IDynamoDBMetricsRepository } from '../../domain/repositories/IDynamoDBMetricsRepository';

@QueryHandler(GetDynamoDBCapacityQuery)
export class GetDynamoDBCapacityHandler implements IQueryHandler<GetDynamoDBCapacityQuery> {
  constructor(
    @Inject(DYNAMODB_TABLE_REPOSITORY) private readonly tableRepo: IDynamoDBTableRepository,
    @Inject(DYNAMODB_METRICS_REPOSITORY) private readonly metricsRepo: IDynamoDBMetricsRepository,
  ) {}

  async execute(query: GetDynamoDBCapacityQuery): Promise<any> {
    const table = await this.tableRepo.findById(query.tableId, query.organizationId);
    if (!table) throw new NotFoundException(`DynamoDB table '${query.tableId}' not found`);

    const startTime = query.startTime ?? new Date(Date.now() - 3600000);
    const endTime = query.endTime ?? new Date();

    const consumed = await this.metricsRepo.getTimeSeries({
      organizationId: query.organizationId,
      tableName: table.name,
      metricNames: ['db.dynamodb.consumed_read_capacity_units', 'db.dynamodb.consumed_write_capacity_units'],
      startTime,
      endTime,
    });

    const provisioned = await this.metricsRepo.getTimeSeries({
      organizationId: query.organizationId,
      tableName: table.name,
      metricNames: ['db.dynamodb.provisioned_read_capacity_units', 'db.dynamodb.provisioned_write_capacity_units'],
      startTime,
      endTime,
    });

    return {
      tableName: table.name,
      billingMode: table.billingMode,
      consumed,
      provisioned,
      autoScalingConfig: table.autoScalingConfig,
    };
  }
}
