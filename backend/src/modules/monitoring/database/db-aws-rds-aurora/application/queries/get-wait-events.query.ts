export class GetWaitEventsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
    public readonly from: Date,
    public readonly to: Date,
  ) {}
}
