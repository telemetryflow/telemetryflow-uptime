import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetIndexStatsQuery } from '../queries/GetIndexStats.query';
import {
  POSTGRES_TABLE_STATS_REPOSITORY,
  IPostgresTableStatsRepository,
} from '../../domain/repositories';

export interface IndexStatEntry {
  schemaname: string;
  tablename: string;
  seqScan: number;
  idxScan: number;
  seqTupRead: number;
  idxTupFetch: number;
}

@QueryHandler(GetIndexStatsQuery)
export class GetIndexStatsHandler
  implements IQueryHandler<GetIndexStatsQuery, IndexStatEntry[]>
{
  constructor(
    @Inject(POSTGRES_TABLE_STATS_REPOSITORY)
    private readonly tableStatsRepo: IPostgresTableStatsRepository,
  ) {}

  async execute(query: GetIndexStatsQuery): Promise<IndexStatEntry[]> {
    const now = new Date();
    const from = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const stats = await this.tableStatsRepo.getIndexStats({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      startTime: from,
      endTime: now,
    });

    let filtered = stats;

    // Filter to show only tables with no index scans (unused indexes)
    if (query.unusedOnly) {
      filtered = filtered.filter((s) => s.idxScan === 0);
    }

    // Filter by minimum bloat percentage (using seqScan as proxy for problematic tables)
    // Note: actual bloat data comes from the bloatPct field in table stats
    // This is a simplified view from the index stats aggregation
    if (query.bloatMin !== undefined) {
      // When bloatMin is set, prefer tables with high sequential scans
      // as they likely have missing/unused indexes
      filtered = filtered.filter(
        (s) => s.seqScan > s.idxScan,
      );
    }

    // Sort
    const sortKey = query.sortBy as keyof IndexStatEntry;
    filtered.sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return bVal - aVal; // default desc
      }
      return String(aVal).localeCompare(String(bVal));
    });

    return filtered;
  }
}
