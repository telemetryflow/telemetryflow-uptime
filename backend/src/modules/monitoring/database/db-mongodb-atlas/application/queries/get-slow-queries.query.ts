/**
 * GetSlowQueries Query
 *
 * Queries ClickHouse for slow MongoDB Atlas queries.
 * Supports filtering by threshold, namespace, and pagination.
 */

export class GetSlowQueriesQuery {
  constructor(
    public readonly connectionId: string,
    public readonly orgId: string,
    public readonly clusterName?: string,
    public readonly from?: Date,
    public readonly to?: Date,
    public readonly threshold?: number,
    public readonly namespace?: string,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}
