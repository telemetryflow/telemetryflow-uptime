export class DashboardUpdatedEvent {
  constructor(
    public readonly dashboardId: string,
    public readonly organizationId: string,
    public readonly updatedBy: string,
    public readonly changes: string[],
    public readonly updatedAt: Date,
  ) {}
}
