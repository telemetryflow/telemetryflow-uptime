export class GetDnsQueriesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly from?: Date,
    public readonly to?: Date,
    public readonly clientService?: string,
    public readonly queryType?: string,
    public readonly responseCode?: string,
    public readonly limit: number = 200,
  ) {}
}
