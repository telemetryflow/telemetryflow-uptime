export class GetDynamoDBTableDetailQuery {
  constructor(
    public readonly tableId: string,
    public readonly organizationId: string,
  ) {}
}
