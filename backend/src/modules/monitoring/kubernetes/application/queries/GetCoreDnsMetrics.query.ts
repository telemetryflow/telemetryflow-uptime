export class GetCoreDnsMetricsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly workspaceId: string,
    public readonly interval: string = "1h",
  ) {}
}
