export class DeviceDeregisteredEvent {
  constructor(
    public readonly deviceId: string,
    public readonly organizationId: string,
  ) {}
}
