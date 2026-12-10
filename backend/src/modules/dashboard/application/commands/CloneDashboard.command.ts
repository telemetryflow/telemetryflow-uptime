export class CloneDashboardCommand {
  constructor(
    public readonly sourceDashboardId: string,
    public readonly organizationId: string,
    public readonly newName: string,
    public readonly createdBy: string,
    public readonly workspaceId?: string,
  ) {}
}
