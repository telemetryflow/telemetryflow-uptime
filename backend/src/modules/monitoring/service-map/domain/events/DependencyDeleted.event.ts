export class DependencyDeletedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly dependencyId: string,
    public readonly organizationId: string,
    public readonly sourceServiceId: string,
    public readonly targetServiceId: string,
  ) {
    this.occurredAt = new Date();
  }
}
