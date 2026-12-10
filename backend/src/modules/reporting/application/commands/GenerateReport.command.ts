export class GenerateReportCommand {
  constructor(
    public readonly reportDefinitionId: string,
    public readonly organizationId: string,
    public readonly triggeredBy: 'scheduler' | 'manual',
    public readonly triggeredByUser?: string,
    public readonly periodStart?: Date,
    public readonly periodEnd?: Date,
  ) {}
}
