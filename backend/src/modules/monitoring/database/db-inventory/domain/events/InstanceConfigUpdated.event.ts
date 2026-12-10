export class InstanceConfigUpdatedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly changedFields: string[],
  ) {}
}
