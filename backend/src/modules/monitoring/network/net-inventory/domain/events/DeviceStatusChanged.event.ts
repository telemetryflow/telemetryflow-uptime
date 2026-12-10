export class DeviceStatusChangedEvent {
  constructor(
    public readonly deviceId: string,
    public readonly previousStatus: string,
    public readonly newStatus: string,
    public readonly organizationId: string,
  ) {}
}
