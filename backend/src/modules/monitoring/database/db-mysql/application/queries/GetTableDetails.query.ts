export class GetTableDetailsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly database: string,
    public readonly table: string,
    public readonly organizationId: string,
  ) {}
}
