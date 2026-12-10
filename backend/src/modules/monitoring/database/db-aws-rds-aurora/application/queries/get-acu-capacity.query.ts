export class GetAcuCapacityQuery {
  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
  ) {}
}
