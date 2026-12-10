/**
 * GetOverview Query
 *
 * Retrieves an aggregated overview across all Confluent Kafka queueing instances
 * for an organization.
 */

export class GetOverviewQuery {
  constructor(
    public readonly organizationId: string,
  ) {}
}
