export class StorageAutoscaleDetectedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly dbInstanceIdentifier: string,
    public readonly organizationId: string,
    public readonly previousStorage: number,
    public readonly newStorage: number,
    public readonly occurredAt: Date = new Date(),
  ) {}
}
