/**
 * GetOverviewStats Query
 *
 * Retrieves aggregate overview statistics for all Atlas connections
 * within an organization.
 */

export class GetOverviewStatsQuery {
  constructor(
    public readonly orgId: string,
  ) {}
}
