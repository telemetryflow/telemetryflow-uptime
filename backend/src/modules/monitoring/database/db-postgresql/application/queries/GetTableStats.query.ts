/**
 * GetTableStats Query
 *
 * Retrieves the latest table-level statistics snapshot for a PostgreSQL instance.
 * Supports sorting by a given field and limiting results.
 */

export class GetTableStatsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly sortBy: string,
    public readonly order: 'asc' | 'desc',
    public readonly limit: number,
    public readonly schema?: string,
    public readonly from?: Date,
    public readonly to?: Date,
  ) {}
}
