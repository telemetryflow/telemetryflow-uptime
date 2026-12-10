/**
 * Query to get aggregated Kubernetes statistics
 */
export class GetKubernetesStatsQuery {
  constructor(
    public readonly organizationId?: string,
    public readonly workspaceId?: string,
    public readonly clusterId?: string,
    public readonly from?: Date,
    public readonly to?: Date,
  ) {}
}
