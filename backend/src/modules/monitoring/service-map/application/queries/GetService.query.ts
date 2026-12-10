export class GetServiceQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
