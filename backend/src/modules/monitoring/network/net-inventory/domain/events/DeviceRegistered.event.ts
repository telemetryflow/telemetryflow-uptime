export class DeviceRegisteredEvent {
  constructor(
    public readonly deviceId: string,
    public readonly deviceType: string,
    public readonly ipAddress: string,
    public readonly organizationId: string,
  ) {}
}
