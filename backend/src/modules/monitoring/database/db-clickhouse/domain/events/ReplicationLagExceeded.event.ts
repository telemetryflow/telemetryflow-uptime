export class ReplicationLagExceededEvent {
  constructor(
    public readonly instanceId: string,
    public readonly replicaName: string,
    public readonly lagSeconds: number,
    public readonly thresholdSeconds: number,
    public readonly organizationId: string,
  ) {}
}
