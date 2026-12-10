import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NotFoundException } from '@nestjs/common';
import { GetSlowQueriesQuery } from '../get-slow-queries.query';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsPostgresqlQueriesClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-queries.clickhouse-repository';

@QueryHandler(GetSlowQueriesQuery)
export class GetSlowQueriesHandler implements IQueryHandler<GetSlowQueriesQuery> {
  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly queriesRepo: RdsPostgresqlQueriesClickHouseRepository,
  ) {}

  async execute(query: GetSlowQueriesQuery) {
    const instance = await this.instanceRepo.findById(query.instanceId);

    if (!instance || instance.organizationId !== query.organizationId) {
      throw new NotFoundException(
        `Instance '${query.instanceId}' not found for this organization`,
      );
    }

    const timeStart = query.timeStart ?? new Date(Date.now() - 3600000);
    const timeEnd = query.timeEnd ?? new Date();

    const result = await this.queriesRepo.getTopQueries({
      organizationId: query.organizationId,
      instanceId: query.instanceId,
      orderBy: 'meanExecTimeMs',
      startTime: timeStart,
      endTime: timeEnd,
      limit: query.limit ?? 20,
    });

    return {
      instance_id: query.instanceId,
      db_instance_identifier: instance.dbInstanceIdentifier,
      slow_queries: result,
      total: result.length,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    };
  }
}
