export class DeleteReportDefinitionCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
