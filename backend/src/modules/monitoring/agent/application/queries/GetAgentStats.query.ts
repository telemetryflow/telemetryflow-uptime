/**
 * Query to get aggregated agent statistics
 */
export class GetAgentStatsQuery {
  constructor(
    public readonly organizationId?: string,
    public readonly workspaceId?: string,
    public readonly from?: Date,
    public readonly to?: Date,
  ) {}
}
