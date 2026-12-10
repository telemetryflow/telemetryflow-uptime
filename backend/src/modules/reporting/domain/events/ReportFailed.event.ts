export class ReportFailedEvent {
  constructor(
    public readonly executionId: string,
    public readonly reportDefinitionId: string,
    public readonly organizationId: string,
    public readonly error: string,
  ) {}
}
