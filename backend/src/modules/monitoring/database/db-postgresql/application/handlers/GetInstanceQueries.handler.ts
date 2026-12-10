import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetInstanceQueriesQuery } from '../queries/GetInstanceQueries.query';
import {
  POSTGRES_QUERY_REPOSITORY,
  IPostgresQueryRepository,
} from '../../domain/repositories';
import { PostgreSQLQueryStat } from '../../shared/types';

@QueryHandler(GetInstanceQueriesQuery)
export class GetInstanceQueriesHandler
  implements IQueryHandler<GetInstanceQueriesQuery, PostgreSQLQueryStat[]>
{
  constructor(
    @Inject(POSTGRES_QUERY_REPOSITORY)
    private readonly queryRepo: IPostgresQueryRepository,
  ) {}

  async execute(
    query: GetInstanceQueriesQuery,
  ): Promise<PostgreSQLQueryStat[]> {
    const results = await this.queryRepo.getTopQueries({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      orderBy: query.sortBy as keyof PostgreSQLQueryStat,
      startTime: query.from,
      endTime: query.to,
      limit: query.limit,
    });

    // Apply optional minimum filters
    let filtered = results;
    if (query.minCalls !== undefined) {
      filtered = filtered.filter((q) => q.calls >= query.minCalls!);
    }
    if (query.minTime !== undefined) {
      filtered = filtered.filter((q) => q.meanExecTimeMs >= query.minTime!);
    }

    return filtered;
  }
}
