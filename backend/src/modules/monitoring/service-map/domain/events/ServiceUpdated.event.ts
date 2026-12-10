export class ServiceUpdatedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly serviceId: string,
    public readonly organizationId: string,
    public readonly updatedFields: string[],
  ) {
    this.occurredAt = new Date();
  }
}
