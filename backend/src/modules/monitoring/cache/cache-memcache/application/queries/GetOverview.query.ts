/**
 * GetOverview Query
 *
 * Retrieves an aggregated overview across all Memcache cache instances
 * for an organization.
 */

export class GetOverviewQuery {
  constructor(
    public readonly organizationId: string,
  ) {}
}
