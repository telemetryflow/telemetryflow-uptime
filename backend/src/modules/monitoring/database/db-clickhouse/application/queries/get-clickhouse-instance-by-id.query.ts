export class GetClickHouseInstanceByIdQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
