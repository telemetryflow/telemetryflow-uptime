export class InstanceStatusChangedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly dbInstanceIdentifier: string,
    public readonly previousStatus: string,
    public readonly newStatus: string,
    public readonly organizationId: string,
    public readonly occurredAt: Date = new Date(),
  ) {}
}
