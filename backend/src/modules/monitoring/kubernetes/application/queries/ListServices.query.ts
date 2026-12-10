export class ListServicesQuery {
  constructor(
    public readonly clusterId: string,
    public readonly organizationId: string,
    public readonly page: number = 1,
    public readonly limit: number = 50,
    public readonly namespaceId?: string,
    public readonly name?: string,
    public readonly type?: string,
  ) {}
}
