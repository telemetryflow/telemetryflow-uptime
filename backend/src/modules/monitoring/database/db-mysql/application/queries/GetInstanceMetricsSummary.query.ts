export class GetInstanceMetricsSummaryQuery {
  constructor(public readonly instanceId: string, public readonly organizationId: string) {}
}
