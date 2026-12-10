export class InstanceRegisteredEvent {
  constructor(
    public readonly instanceId: string,
    public readonly name: string,
    public readonly type: string,
    public readonly organizationId: string,
  ) {}
}
