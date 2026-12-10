export class IngestCloudwatchMetricsCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly startTime: Date,
    public readonly endTime: Date,
  ) {}
}
