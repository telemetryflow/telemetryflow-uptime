export class ReplicaLagExceededEvent {
  constructor(
    public readonly instanceId: string,
    public readonly dbInstanceIdentifier: string,
    public readonly organizationId: string,
    public readonly lagSeconds: number,
    public readonly thresholdSeconds: number,
    public readonly occurredAt: Date = new Date(),
  ) {}
}
