/**
 * GetOverview Query
 *
 * Retrieves an aggregated overview across all Pub/Sub queueing instances
 * for an organization.
 */

export class GetOverviewQuery {
  constructor(
    public readonly organizationId: string,
  ) {}
}
