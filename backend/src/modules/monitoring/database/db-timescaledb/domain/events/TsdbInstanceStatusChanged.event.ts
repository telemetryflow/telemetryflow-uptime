export class TsdbInstanceStatusChangedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly oldStatus: string,
    public readonly newStatus: string,
    public readonly organizationId: string,
  ) {}
}
