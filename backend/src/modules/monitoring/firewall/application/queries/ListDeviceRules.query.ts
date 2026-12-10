export class ListDeviceRulesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly deviceId: string,
  ) {}
}
