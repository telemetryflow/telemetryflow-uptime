export class DeleteDashboardCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly deletedBy: string,
  ) {}
}
