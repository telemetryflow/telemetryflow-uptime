export class ListAuroraClustersQuery {
  constructor(
    public readonly organizationId: string,
    public readonly engineType?: string,
    public readonly status?: string,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}
