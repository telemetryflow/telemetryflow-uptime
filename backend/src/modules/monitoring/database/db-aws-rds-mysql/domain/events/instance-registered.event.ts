export class InstanceRegisteredEvent {
  constructor(
    public readonly instanceId: string,
    public readonly dbInstanceIdentifier: string,
    public readonly organizationId: string,
    public readonly occurredAt: Date = new Date(),
  ) {}
}
