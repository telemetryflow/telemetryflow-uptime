export class DeleteReportExecutionCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
