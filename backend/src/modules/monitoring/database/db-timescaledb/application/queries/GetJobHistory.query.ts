export class GetJobHistoryQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly jobName?: string,
    public readonly limit?: number,
  ) {}
}
