import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetDynamoDBTableMetricsQuery } from '../queries/GetDynamoDBTableMetrics.query';
import { DYNAMODB_TABLE_REPOSITORY, IDynamoDBTableRepository } from '../../domain/repositories/IDynamoDBTableRepository';
import { DYNAMODB_METRICS_REPOSITORY, IDynamoDBMetricsRepository } from '../../domain/repositories/IDynamoDBMetricsRepository';
import { MetricsCache, getModuleCache } from '../../../shared/MetricsCache';

@QueryHandler(GetDynamoDBTableMetricsQuery)
export class GetDynamoDBTableMetricsHandler implements IQueryHandler<GetDynamoDBTableMetricsQuery> {
  private readonly cache = getModuleCache('db-aws-dynamodb');

  constructor(
    @Inject(DYNAMODB_TABLE_REPOSITORY) private readonly tableRepo: IDynamoDBTableRepository,
    @Inject(DYNAMODB_METRICS_REPOSITORY) private readonly metricsRepo: IDynamoDBMetricsRepository,
  ) {}

  async execute(query: GetDynamoDBTableMetricsQuery): Promise<any[]> {
    const cacheKey = MetricsCache.buildKey({
      organizationId: query.organizationId,
      t: query.tableId, m: query.metricNames, f: query.startTime?.getTime(), to: query.endTime?.getTime(), s: query.stepSeconds,
    });
    const cached = this.cache.get<any[]>(cacheKey);
    if (cached) return cached;

    const table = await this.tableRepo.findById(query.tableId, query.organizationId);
    if (!table) throw new NotFoundException(`DynamoDB table '${query.tableId}' not found`);

    const result = await this.metricsRepo.getTimeSeries({
      organizationId: query.organizationId,
      tableName: table.name,
      metricNames: query.metricNames,
      startTime: query.startTime,
      endTime: query.endTime,
      stepSeconds: query.stepSeconds,
      rollup: query.rollup,
    });

    this.cache.set(cacheKey, result);
    return result;
  }
}
