/**
 * GetOverview Query
 *
 * Retrieves an aggregated overview across all PostgreSQL instances for an organization.
 * Includes counts by status, health summary, and top-level metric aggregates.
 */

export class GetOverviewQuery {
  constructor(
    public readonly organizationId: string,
  ) {}
}
