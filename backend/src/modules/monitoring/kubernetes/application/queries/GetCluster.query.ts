export class GetClusterQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
