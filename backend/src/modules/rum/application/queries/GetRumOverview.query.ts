export class GetRumOverviewQuery {
  constructor(
    public readonly organizationId: string,
    public readonly from?: string,
    public readonly to?: string,
    public readonly appId?: string,
  ) {}
}
