import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetTableStatsQuery } from '../queries/GetTableStats.query';
import {
  POSTGRES_TABLE_STATS_REPOSITORY,
  IPostgresTableStatsRepository,
} from '../../domain/repositories';
import { PostgreSQLTableStat } from '../../shared/types';

@QueryHandler(GetTableStatsQuery)
export class GetTableStatsHandler
  implements IQueryHandler<GetTableStatsQuery, PostgreSQLTableStat[]>
{
  constructor(
    @Inject(POSTGRES_TABLE_STATS_REPOSITORY)
    private readonly tableStatsRepo: IPostgresTableStatsRepository,
  ) {}

  async execute(query: GetTableStatsQuery): Promise<PostgreSQLTableStat[]> {
    const now = query.to ?? new Date();
    const from = query.from ?? new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const stats = await this.tableStatsRepo.getTableStats({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      startTime: from,
      endTime: now,
      schemaname: query.schema,
      limit: query.limit ?? 100,
    });

    // Apply client-side sorting
    if (query.sortBy) {
      const sortKey = query.sortBy as keyof PostgreSQLTableStat;
      const orderMultiplier = query.order === 'asc' ? 1 : -1;
      stats.sort((a, b) => {
        const aVal = a[sortKey];
        const bVal = b[sortKey];
        if (aVal == null && bVal == null) return 0;
        if (aVal == null) return 1;
        if (bVal == null) return -1;
        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return (aVal - bVal) * orderMultiplier;
        }
        return String(aVal).localeCompare(String(bVal)) * orderMultiplier;
      });
    }

    return stats.slice(0, query.limit ?? 100);
  }
}
