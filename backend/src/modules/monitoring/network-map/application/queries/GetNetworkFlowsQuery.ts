export class GetNetworkFlowsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly from?: Date,
    public readonly to?: Date,
    public readonly clientService?: string,
    public readonly serverService?: string,
    public readonly isExternal?: boolean,
    public readonly limit: number = 200,
  ) {}
}
