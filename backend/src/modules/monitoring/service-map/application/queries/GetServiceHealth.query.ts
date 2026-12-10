export class GetServiceHealthQuery {
  constructor(
    public readonly serviceId: string,
    public readonly organizationId: string,
    public readonly from?: string,
    public readonly to?: string,
  ) {}
}
