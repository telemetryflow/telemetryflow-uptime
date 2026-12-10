export class ListQueryDigestsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly from: string,
    public readonly to: string,
    public readonly sort: string,
    public readonly order: string,
    public readonly schema: string | undefined,
    public readonly page: number,
    public readonly pageSize: number,
    public readonly organizationId: string,
  ) {}
}
