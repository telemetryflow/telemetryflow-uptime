export class StorageAutoscaleDetectedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly dbInstanceIdentifier: string,
    public readonly previousAllocatedGb: number,
    public readonly newAllocatedGb: number,
    public readonly maxAllocatedGb?: number,
  ) {
    this.occurredAt = new Date();
  }
}
