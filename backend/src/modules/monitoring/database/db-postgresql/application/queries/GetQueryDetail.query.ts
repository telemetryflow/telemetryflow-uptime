/**
 * GetQueryDetail Query
 *
 * Retrieves time-series data for a single query identified by its queryid
 * from pg_stat_statements within a given time range.
 */

export class GetQueryDetailQuery {
  constructor(
    public readonly instanceId: string,
    public readonly queryid: number,
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
  ) {}
}
