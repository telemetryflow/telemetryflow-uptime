export class GetServiceDependenciesQuery {
  constructor(
    public readonly serviceId: string,
    public readonly organizationId: string,
  ) {}
}
