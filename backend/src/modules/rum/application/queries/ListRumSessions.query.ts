export class ListRumSessionsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page: number = 1,
    public readonly pageSize: number = 20,
    public readonly from?: string,
    public readonly to?: string,
    public readonly appId?: string,
    public readonly country?: string,
    public readonly deviceType?: string,
    public readonly browser?: string,
    public readonly hasError?: boolean,
    public readonly minDurationMs?: number,
  ) {}
}
