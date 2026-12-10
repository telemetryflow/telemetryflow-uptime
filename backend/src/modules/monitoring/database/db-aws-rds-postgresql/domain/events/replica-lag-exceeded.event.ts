export class ReplicaLagExceededEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly dbInstanceIdentifier: string,
    public readonly replicaIdentifier: string,
    public readonly lagSeconds: number,
    public readonly thresholdSeconds: number,
  ) {
    this.occurredAt = new Date();
  }
}
