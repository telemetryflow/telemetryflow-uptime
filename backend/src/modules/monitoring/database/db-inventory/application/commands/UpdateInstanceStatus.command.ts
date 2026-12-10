export class UpdateInstanceStatusCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly status: string,
    public readonly maintenanceUntil?: Date,
  ) {}
}
