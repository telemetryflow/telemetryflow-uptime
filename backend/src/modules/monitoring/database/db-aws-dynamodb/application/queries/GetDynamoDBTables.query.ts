export class GetDynamoDBTablesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly region?: string,
    public readonly instanceId?: string,
    public readonly billingMode?: string,
    public readonly page?: number,
    public readonly pageSize?: number,
  ) {}
}
