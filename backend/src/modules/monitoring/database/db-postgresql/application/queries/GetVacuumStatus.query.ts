/**
 * GetVacuumStatus Query
 *
 * Retrieves aggregated vacuum/autovacuum metrics for a PostgreSQL instance,
 * including XID wraparound risk indicators.
 */

export class GetVacuumStatusQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
