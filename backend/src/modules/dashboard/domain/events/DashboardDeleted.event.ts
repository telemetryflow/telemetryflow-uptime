export class DashboardDeletedEvent {
  constructor(
    public readonly dashboardId: string,
    public readonly organizationId: string,
    public readonly deletedBy: string,
    public readonly deletedAt: Date,
  ) {}
}
