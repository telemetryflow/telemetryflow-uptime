export class GetDynamoDBContributorInsightsQuery {
  constructor(
    public readonly tableId: string,
    public readonly organizationId: string,
    public readonly insightType?: 'ACCESSED' | 'THROTTLED',
    public readonly limit?: number,
  ) {}
}
