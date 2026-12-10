export class UpdateDeviceStatusCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly status: string,
    public readonly error?: string,
  ) {}
}
