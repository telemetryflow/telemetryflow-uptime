export class GetAuroraEventsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly eventType?: string,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}
