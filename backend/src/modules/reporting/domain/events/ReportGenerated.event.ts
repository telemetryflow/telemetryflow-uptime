export class ReportGeneratedEvent {
  constructor(
    public readonly executionId: string,
    public readonly reportDefinitionId: string,
    public readonly organizationId: string,
    public readonly reportType: string,
    public readonly periodStart: Date,
    public readonly periodEnd: Date,
    public readonly executionTimeMs: number,
  ) {}
}
