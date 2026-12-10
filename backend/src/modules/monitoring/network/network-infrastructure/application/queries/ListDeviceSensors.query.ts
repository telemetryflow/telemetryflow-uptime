export class ListDeviceSensorsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly deviceId: string,
  ) {}
}
