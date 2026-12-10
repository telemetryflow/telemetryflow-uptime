export class ListClustersQuery {
  constructor(
    public readonly page: number = 1,
    public readonly limit: number = 20,
    public readonly organizationId?: string,
    public readonly workspaceId?: string,
    public readonly tenantId?: string,
    public readonly provider?: string,
    public readonly status?: string,
    public readonly name?: string,
    public readonly region?: string,
  ) {}
}
