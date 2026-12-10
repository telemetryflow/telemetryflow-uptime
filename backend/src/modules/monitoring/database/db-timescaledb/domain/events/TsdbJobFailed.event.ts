export class TsdbJobFailedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly jobId: number,
    public readonly applicationName: string,
    public readonly organizationId: string,
  ) {}
}
