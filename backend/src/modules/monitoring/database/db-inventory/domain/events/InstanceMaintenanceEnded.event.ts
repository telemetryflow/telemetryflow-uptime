export class InstanceMaintenanceEndedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly reason: 'manual' | 'expired',
  ) {}
}
