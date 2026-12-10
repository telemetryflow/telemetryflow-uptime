export class GetDeviceQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
