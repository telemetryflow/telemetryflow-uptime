export class InstanceDeregisteredEvent {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
