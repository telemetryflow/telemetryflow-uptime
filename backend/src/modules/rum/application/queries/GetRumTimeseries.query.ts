export class GetRumTimeseriesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly from?: string,
    public readonly to?: string,
    public readonly intervalSec?: number,
    public readonly appId?: string,
  ) {}
}
