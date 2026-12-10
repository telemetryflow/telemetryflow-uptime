export class InstanceRegisteredEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly dbInstanceIdentifier: string,
    public readonly engine: string,
    public readonly credentialId: string,
  ) {
    this.occurredAt = new Date();
  }
}
