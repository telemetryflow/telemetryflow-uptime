export class ListDeploymentsQuery {
  constructor(
    public readonly clusterId: string,
    public readonly organizationId: string,
    public readonly page: number = 1,
    public readonly limit: number = 50,
    public readonly namespaceId?: string,
    public readonly name?: string,
    public readonly status?: "healthy" | "progressing" | "degraded" | "failed",
  ) {}
}
