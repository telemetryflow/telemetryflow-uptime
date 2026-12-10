import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetQueryDetailQuery } from '../queries/GetQueryDetail.query';
import {
  POSTGRES_QUERY_REPOSITORY,
  IPostgresQueryRepository,
} from '../../domain/repositories';
import { PostgreSQLQueryStat } from '../../shared/types';

@QueryHandler(GetQueryDetailQuery)
export class GetQueryDetailHandler
  implements IQueryHandler<GetQueryDetailQuery, PostgreSQLQueryStat>
{
  constructor(
    @Inject(POSTGRES_QUERY_REPOSITORY)
    private readonly queryRepo: IPostgresQueryRepository,
  ) {}

  async execute(query: GetQueryDetailQuery): Promise<PostgreSQLQueryStat> {
    const result = await this.queryRepo.getQueryDetail({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      queryid: query.queryid,
      startTime: query.from,
      endTime: query.to,
    });

    if (!result) {
      throw new NotFoundException(
        `Query ${query.queryid} not found for instance ${query.instanceId}`,
      );
    }

    return result;
  }
}
