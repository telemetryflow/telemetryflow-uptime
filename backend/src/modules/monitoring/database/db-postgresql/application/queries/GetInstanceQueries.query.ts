/**
 * GetInstanceQueries Query
 *
 * Retrieves top-N query statistics for a PostgreSQL instance, sorted by
 * a given metric (e.g. total_exec_time_ms, calls). Delegates to
 * PostgresQueryRepository.getTopQueries().
 */

export class GetInstanceQueriesQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly sortBy: string,
    public readonly order: 'asc' | 'desc',
    public readonly limit: number,
    public readonly from: Date,
    public readonly to: Date,
    public readonly minCalls?: number,
    public readonly minTime?: number,
  ) {}
}
