export class GetRumErrorGroupQuery {
  constructor(
    public readonly organizationId: string,
    public readonly fingerprint: string,
    public readonly from?: string,
    public readonly to?: string,
    public readonly appId?: string,
  ) {}
}
