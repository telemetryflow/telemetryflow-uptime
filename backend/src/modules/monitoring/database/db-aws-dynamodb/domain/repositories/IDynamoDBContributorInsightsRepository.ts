export const DYNAMODB_CONTRIBUTOR_INSIGHTS_REPOSITORY = Symbol('DYNAMODB_CONTRIBUTOR_INSIGHTS_REPOSITORY');

export interface ContributorInsight {
  timestamp: Date;
  tenantId: string;
  organizationId: string;
  workspaceId: string;
  instanceId: string;
  tableName: string;
  region: string;
  insightType: string;
  partitionKey: string;
  sortKey: string;
  requestCount: number;
  percentage: number;
  collectedAt: Date;
}

export interface IDynamoDBContributorInsightsRepository {
  insertInsights(insights: ContributorInsight[]): Promise<void>;
  getTopKeys(params: {
    organizationId: string;
    tableName: string;
    insightType: 'ACCESSED' | 'THROTTLED';
    limit?: number;
  }): Promise<ContributorInsight[]>;
}
