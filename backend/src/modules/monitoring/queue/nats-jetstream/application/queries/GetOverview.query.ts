/**
 * GetOverview Query
 *
 * Retrieves an aggregated overview across all NATS JetStream instances
 * for an organization.
 */
export class GetOverviewQuery {
  constructor(public readonly organizationId: string) {}
}
