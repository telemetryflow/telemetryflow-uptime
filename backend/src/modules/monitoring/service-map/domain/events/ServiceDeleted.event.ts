export class ServiceDeletedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly serviceId: string,
    public readonly organizationId: string,
    public readonly name: string,
  ) {
    this.occurredAt = new Date();
  }
}
