export class InstanceMaintenanceStartedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly until?: Date,
  ) {}
}
