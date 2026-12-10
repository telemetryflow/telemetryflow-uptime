export class DeregisterDeviceCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
