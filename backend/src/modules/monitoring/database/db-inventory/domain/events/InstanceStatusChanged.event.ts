export class InstanceStatusChangedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly type: string,
    public readonly oldStatus: string,
    public readonly newStatus: string,
    public readonly reason?: string,
  ) {}
}
