export class GetCockroachdbInstanceByIdQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
