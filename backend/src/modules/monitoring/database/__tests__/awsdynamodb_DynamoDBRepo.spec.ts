import { IDynamoDBContributorInsightsRepository, ContributorInsight } from '../db-aws-dynamodb/domain/repositories/IDynamoDBContributorInsightsRepository';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('IDynamoDBContributorInsightsRepository mock implementation', () => {
  let repo: IDynamoDBContributorInsightsRepository;

  const mockInsight: ContributorInsight = {
    timestamp: new Date(),
    tenantId: 't-1',
    organizationId: SEED_ORG_ID,
    workspaceId: 'ws-1',
    instanceId: 'inst-1',
    tableName: 'users',
    region: 'us-east-1',
    insightType: 'ACCESSED',
    partitionKey: 'pk',
    sortKey: 'sk',
    requestCount: 100,
    percentage: 85.5,
    collectedAt: new Date(),
  };

  beforeEach(() => {
    repo = {
      insertInsights: jest.fn().mockResolvedValue(undefined),
      getTopKeys: jest.fn().mockResolvedValue([mockInsight]),
    };
  });

  it('should insert insights', async () => {
    await repo.insertInsights([mockInsight]);
    expect(repo.insertInsights).toHaveBeenCalledWith([mockInsight]);
  });

  it('should get top keys with params', async () => {
    const result = await repo.getTopKeys({
      organizationId: SEED_ORG_ID,
      tableName: 'users',
      insightType: 'ACCESSED',
      limit: 10,
    });
    expect(result).toHaveLength(1);
    expect(result[0].tableName).toBe('users');
  });
});
