export class ReplicationLagExceededEvent {
  constructor(
    public readonly instanceId: string,
    public readonly lagSeconds: number,
    public readonly organizationId: string,
  ) {}
}
