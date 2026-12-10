import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NotFoundException } from '@nestjs/common';
import { GetEventsQuery } from '../get-events.query';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsPostgresqlEventsClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-events.clickhouse-repository';

@QueryHandler(GetEventsQuery)
export class GetEventsHandler implements IQueryHandler<GetEventsQuery> {
  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly eventsRepo: RdsPostgresqlEventsClickHouseRepository,
  ) {}

  async execute(query: GetEventsQuery) {
    const instance = await this.instanceRepo.findById(query.instanceId);

    if (!instance || instance.organizationId !== query.organizationId) {
      throw new NotFoundException(
        `Instance '${query.instanceId}' not found for this organization`,
      );
    }

    const timeStart = query.timeStart ?? new Date(Date.now() - 3600000);
    const timeEnd = query.timeEnd ?? new Date();

    const result = await this.eventsRepo.getEvents({
      organizationId: query.organizationId,
      instanceId: query.instanceId,
      startTime: timeStart,
      endTime: timeEnd,
      eventTypes: query.eventCategory ? [query.eventCategory] : undefined,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });

    return {
      instance_id: query.instanceId,
      db_instance_identifier: instance.dbInstanceIdentifier,
      events: result.events,
      total: result.total,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    };
  }
}
