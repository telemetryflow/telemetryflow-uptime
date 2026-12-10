export class GetDeviceSlaQuery {
  constructor(
    public readonly organizationId: string,
    public readonly deviceId: string,
    public readonly from: string,
    public readonly to: string,
    public readonly slaTarget: number,
  ) {}
}
