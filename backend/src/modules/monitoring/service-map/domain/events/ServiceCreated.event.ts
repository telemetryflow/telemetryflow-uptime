export class ServiceCreatedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly serviceId: string,
    public readonly organizationId: string,
    public readonly name: string,
    public readonly type: string,
  ) {
    this.occurredAt = new Date();
  }
}
