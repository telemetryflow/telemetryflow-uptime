export class GetInstancesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly status?: string,
    public readonly engineVersion?: string,
    public readonly region?: string,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}
