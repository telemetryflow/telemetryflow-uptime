export class GetTsdbInstanceQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
