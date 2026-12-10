export class DashboardCreatedEvent {
  constructor(
    public readonly dashboardId: string,
    public readonly organizationId: string,
    public readonly name: string,
    public readonly createdBy: string,
    public readonly createdAt: Date,
  ) {}
}
