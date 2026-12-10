export class GetPVMetricsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
    public readonly pvName: string,
    public readonly interval: string = "1h",
  ) {}
}
