export class DependencyCreatedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly dependencyId: string,
    public readonly organizationId: string,
    public readonly sourceServiceId: string,
    public readonly targetServiceId: string,
    public readonly type: string,
  ) {
    this.occurredAt = new Date();
  }
}
