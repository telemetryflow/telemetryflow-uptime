import { GetDynamoDBTablesHandler } from '../db-aws-dynamodb/application/handlers/GetDynamoDBTables.handler';
import { GetDynamoDBTableDetailHandler } from '../db-aws-dynamodb/application/handlers/GetDynamoDBTableDetail.handler';
import { GetDynamoDBTableMetricsHandler } from '../db-aws-dynamodb/application/handlers/GetDynamoDBTableMetrics.handler';
import { GetDynamoDBIndexMetricsHandler } from '../db-aws-dynamodb/application/handlers/GetDynamoDBIndexMetrics.handler';
import { GetDynamoDBCapacityHandler } from '../db-aws-dynamodb/application/handlers/GetDynamoDBCapacity.handler';
import { SyncDynamoDBTablesHandler } from '../db-aws-dynamodb/application/handlers/SyncDynamoDBTables.handler';
import { CollectDynamoDBMetricsHandler } from '../db-aws-dynamodb/application/handlers/CollectDynamoDBMetrics.handler';
import { CollectDynamoDBMetadataHandler } from '../db-aws-dynamodb/application/handlers/CollectDynamoDBMetadata.handler';
import { CreateDynamoDBAlertRuleHandler } from '../db-aws-dynamodb/application/handlers/CreateDynamoDBAlertRule.handler';
import { EvaluateDynamoDBAlertsHandler } from '../db-aws-dynamodb/application/handlers/EvaluateDynamoDBAlerts.handler';
import { GetDynamoDBAlertsHandler } from '../db-aws-dynamodb/application/handlers/GetDynamoDBAlerts.handler';
import { GetDynamoDBTablesQuery } from '../db-aws-dynamodb/application/queries/GetDynamoDBTables.query';
import { GetDynamoDBTableDetailQuery } from '../db-aws-dynamodb/application/queries/GetDynamoDBTableDetail.query';
import { GetDynamoDBTableMetricsQuery } from '../db-aws-dynamodb/application/queries/GetDynamoDBTableMetrics.query';
import { GetDynamoDBIndexMetricsQuery } from '../db-aws-dynamodb/application/queries/GetDynamoDBIndexMetrics.query';
import { GetDynamoDBCapacityQuery } from '../db-aws-dynamodb/application/queries/GetDynamoDBCapacity.query';
import { SyncDynamoDBTablesCommand } from '../db-aws-dynamodb/application/commands/SyncDynamoDBTables.command';
import { CollectDynamoDBMetricsCommand } from '../db-aws-dynamodb/application/commands/CollectDynamoDBMetrics.command';
import { CollectDynamoDBMetadataCommand } from '../db-aws-dynamodb/application/commands/CollectDynamoDBMetadata.command';
import { CreateDynamoDBAlertRuleCommand } from '../db-aws-dynamodb/application/commands/CreateDynamoDBAlertRule.command';
import { EvaluateDynamoDBAlertsCommand } from '../db-aws-dynamodb/application/commands/EvaluateDynamoDBAlerts.command';
import { GetDynamoDBAlertsQuery } from '../db-aws-dynamodb/application/queries/GetDynamoDBAlerts.query';
import { CollectContributorInsightsCommand } from '../db-aws-dynamodb/application/commands/CollectContributorInsights.command';
import { CollectDAXMetricsCommand } from '../db-aws-dynamodb/application/commands/CollectDAXMetrics.command';
import { GetDAXClusterMetricsQuery } from '../db-aws-dynamodb/application/queries/GetDAXClusterMetrics.query';
import { GetDAXClustersQuery } from '../db-aws-dynamodb/application/queries/GetDAXClusters.query';
import { GetDynamoDBAccountLimitsQuery } from '../db-aws-dynamodb/application/queries/GetDynamoDBAccountLimits.query';
import { GetDynamoDBContributorInsightsQuery } from '../db-aws-dynamodb/application/queries/GetDynamoDBContributorInsights.query';
import { GetDynamoDBGlobalTableQuery } from '../db-aws-dynamodb/application/queries/GetDynamoDBGlobalTable.query';
import { GetDynamoDBStreamsQuery } from '../db-aws-dynamodb/application/queries/GetDynamoDBStreams.query';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

const makeTable = (overrides: Record<string, any> = {}) => ({
  id: 'tbl-001',
  name: 'users',
  instanceId: 'inst-001',
  region: 'us-east-1',
  tableArn: 'arn:aws:dynamodb:us-east-1:123:table/users',
  tableStatus: 'ACTIVE',
  billingMode: 'PAY_PER_REQUEST',
  tableClass: 'STANDARD',
  itemCount: 1000,
  sizeBytes: 2048,
  keySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
  attributeDefinitions: [{ AttributeName: 'id', AttributeType: 'S' }],
  gsiConfig: [
    { IndexName: 'email-index', IndexStatus: 'ACTIVE' },
    { IndexName: 'created-index', IndexStatus: 'ACTIVE' },
  ],
  lsiConfig: [],
  replicaRegions: [],
  autoScalingConfig: {},
  streamEnabled: false,
  streamArn: null,
  streamViewType: null,
  sseEnabled: false,
  pointInTimeRecovery: false,
  ttlEnabled: false,
  ttlAttribute: null,
  tags: {},
  provider: 'aws-dynamodb',
  organizationId: SEED_ORG_ID,
  workspaceId: 'ws-001',
  tenantId: 'ten-001',
  isDeregistered: jest.fn().mockReturnValue(false),
  updateFromAws: jest.fn(),
  ...overrides,
});

function createTableRepo() {
  return {
    findAll: jest.fn(),
    findById: jest.fn(),
    findByInstance: jest.fn(),
    findByInstanceAndName: jest.fn(),
    save: jest.fn(),
    softDelete: jest.fn(),
  };
}

function createMetricsRepo() {
  return {
    getTimeSeries: jest.fn(),
    insertBatch: jest.fn(),
  };
}

function createMetadataRepo() {
  return {
    getLatestSnapshot: jest.fn(),
    insertSnapshot: jest.fn(),
  };
}

function createAlertRepo() {
  return {
    save: jest.fn(),
    findActiveRules: jest.fn(),
    findByTable: jest.fn(),
  };
}

function createDynamoDBClient() {
  return {
    listTables: jest.fn(),
    describeTable: jest.fn(),
    describeContinuousBackups: jest.fn(),
    describeTimeToLive: jest.fn(),
    describeTableReplicaAutoScaling: jest.fn(),
    listTags: jest.fn(),
  };
}

function createCloudWatchClient() {
  return {
    getTableMetrics: jest.fn(),
  };
}

describe('GetDynamoDBTablesHandler', () => {
  let handler: GetDynamoDBTablesHandler;
  let tableRepo: ReturnType<typeof createTableRepo>;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    tableRepo = createTableRepo();
    metricsRepo = createMetricsRepo();
    handler = new GetDynamoDBTablesHandler(tableRepo as any, metricsRepo as any);
  });

  it('should return enriched tables with throttle count', async () => {
    const tables = [makeTable()];
    tableRepo.findAll.mockResolvedValue({ items: tables, total: 1 });
    metricsRepo.getTimeSeries.mockResolvedValue([{ value: 5 }, { value: 3 }]);

    const query = new GetDynamoDBTablesQuery(SEED_ORG_ID, 'us-east-1');
    const result = await handler.execute(query);

    expect(result.total).toBe(1);
    expect(result.items[0].throttleCount24h).toBe(8);
    expect(metricsRepo.getTimeSeries).toHaveBeenCalledWith(
      expect.objectContaining({
        metricNames: ['db.dynamodb.read_throttle_events', 'db.dynamodb.write_throttle_events'],
        rollup: '1h',
      }),
    );
  });

  it('should return tables with zero throttle count', async () => {
    tableRepo.findAll.mockResolvedValue({ items: [makeTable()], total: 1 });
    metricsRepo.getTimeSeries.mockResolvedValue([]);

    const query = new GetDynamoDBTablesQuery(SEED_ORG_ID);
    const result = await handler.execute(query);

    expect(result.items[0].throttleCount24h).toBe(0);
  });

  it('should pass filters to repo', async () => {
    tableRepo.findAll.mockResolvedValue({ items: [], total: 0 });

    const query = new GetDynamoDBTablesQuery(SEED_ORG_ID, 'eu-west-1', 'inst-1', 'PROVISIONED', 2, 10);
    await handler.execute(query);

    expect(tableRepo.findAll).toHaveBeenCalledWith(SEED_ORG_ID, {
      region: 'eu-west-1',
      instanceId: 'inst-1',
      billingMode: 'PROVISIONED',
      page: 2,
      pageSize: 10,
    });
  });
});

describe('GetDynamoDBTableDetailHandler', () => {
  let handler: GetDynamoDBTableDetailHandler;
  let tableRepo: ReturnType<typeof createTableRepo>;
  let metadataRepo: ReturnType<typeof createMetadataRepo>;

  beforeEach(() => {
    tableRepo = createTableRepo();
    metadataRepo = createMetadataRepo();
    handler = new GetDynamoDBTableDetailHandler(tableRepo as any, metadataRepo as any);
  });

  it('should return table with config snapshot', async () => {
    const table = makeTable();
    tableRepo.findById.mockResolvedValue(table);
    metadataRepo.getLatestSnapshot.mockResolvedValue({ version: 100 });

    const query = new GetDynamoDBTableDetailQuery('tbl-001', SEED_ORG_ID);
    const result = await handler.execute(query);

    expect(result.configSnapshot).toEqual({ version: 100 });
    expect(result.name).toBe('users');
  });

  it('should throw NotFoundException when table not found', async () => {
    tableRepo.findById.mockResolvedValue(null);

    const query = new GetDynamoDBTableDetailQuery('tbl-999', SEED_ORG_ID);
    await expect(handler.execute(query)).rejects.toThrow('not found');
  });
});

describe('GetDynamoDBTableMetricsHandler', () => {
  let handler: GetDynamoDBTableMetricsHandler;
  let tableRepo: ReturnType<typeof createTableRepo>;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    tableRepo = createTableRepo();
    metricsRepo = createMetricsRepo();
    handler = new GetDynamoDBTableMetricsHandler(tableRepo as any, metricsRepo as any);
  });

  it('should return metrics for table', async () => {
    const table = makeTable();
    tableRepo.findById.mockResolvedValue(table);
    const metrics = [{ timestamp: '2026-01-01', value: 100 }];
    metricsRepo.getTimeSeries.mockResolvedValue(metrics);

    const query = new GetDynamoDBTableMetricsQuery(
      'tbl-001', SEED_ORG_ID, ['ConsumedReadCapacityUnits'],
      new Date('2026-01-01'), new Date('2026-01-02'),
    );
    const result = await handler.execute(query);

    expect(result).toEqual(metrics);
    expect(metricsRepo.getTimeSeries).toHaveBeenCalledWith(
      expect.objectContaining({ tableName: 'users', metricNames: ['ConsumedReadCapacityUnits'] }),
    );
  });

  it('should throw NotFoundException when table not found', async () => {
    tableRepo.findById.mockResolvedValue(null);

    const query = new GetDynamoDBTableMetricsQuery(
      'tbl-999', SEED_ORG_ID, [], new Date(), new Date(),
    );
    await expect(handler.execute(query)).rejects.toThrow('not found');
  });
});

describe('GetDynamoDBIndexMetricsHandler', () => {
  let handler: GetDynamoDBIndexMetricsHandler;
  let tableRepo: ReturnType<typeof createTableRepo>;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    tableRepo = createTableRepo();
    metricsRepo = createMetricsRepo();
    handler = new GetDynamoDBIndexMetricsHandler(tableRepo as any, metricsRepo as any);
  });

  it('should return metrics for specific index', async () => {
    const table = makeTable();
    tableRepo.findById.mockResolvedValue(table);
    metricsRepo.getTimeSeries.mockResolvedValue([{ value: 10 }]);

    const query = new GetDynamoDBIndexMetricsQuery('tbl-001', SEED_ORG_ID, 'email-index');
    const result = await handler.execute(query);

    expect(result.table).toBe('users');
    expect(result.indexes).toHaveLength(1);
    expect(result.indexes[0].indexName).toBe('email-index');
  });

  it('should return metrics for all indexes when no indexName', async () => {
    const table = makeTable();
    tableRepo.findById.mockResolvedValue(table);
    metricsRepo.getTimeSeries.mockResolvedValue([]);

    const query = new GetDynamoDBIndexMetricsQuery('tbl-001', SEED_ORG_ID);
    const result = await handler.execute(query);

    expect(result.indexes).toHaveLength(2);
  });

  it('should throw NotFoundException when table not found', async () => {
    tableRepo.findById.mockResolvedValue(null);

    const query = new GetDynamoDBIndexMetricsQuery('tbl-999', SEED_ORG_ID);
    await expect(handler.execute(query)).rejects.toThrow('not found');
  });

  it('should use default time range when not provided', async () => {
    const table = makeTable();
    tableRepo.findById.mockResolvedValue(table);
    metricsRepo.getTimeSeries.mockResolvedValue([]);

    const query = new GetDynamoDBIndexMetricsQuery('tbl-001', SEED_ORG_ID);
    await handler.execute(query);

    expect(metricsRepo.getTimeSeries).toHaveBeenCalledWith(
      expect.objectContaining({
        startTime: expect.any(Date),
        endTime: expect.any(Date),
      }),
    );
  });
});

describe('GetDynamoDBCapacityHandler', () => {
  let handler: GetDynamoDBCapacityHandler;
  let tableRepo: ReturnType<typeof createTableRepo>;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    tableRepo = createTableRepo();
    metricsRepo = createMetricsRepo();
    handler = new GetDynamoDBCapacityHandler(tableRepo as any, metricsRepo as any);
  });

  it('should return consumed and provisioned capacity', async () => {
    const table = makeTable();
    tableRepo.findById.mockResolvedValue(table);
    metricsRepo.getTimeSeries
      .mockResolvedValueOnce([{ value: 50 }])
      .mockResolvedValueOnce([{ value: 100 }]);

    const query = new GetDynamoDBCapacityQuery('tbl-001', SEED_ORG_ID);
    const result = await handler.execute(query);

    expect(result.tableName).toBe('users');
    expect(result.billingMode).toBe('PAY_PER_REQUEST');
    expect(result.consumed).toEqual([{ value: 50 }]);
    expect(result.provisioned).toEqual([{ value: 100 }]);
    expect(result.autoScalingConfig).toEqual({});
  });

  it('should throw NotFoundException when table not found', async () => {
    tableRepo.findById.mockResolvedValue(null);

    const query = new GetDynamoDBCapacityQuery('tbl-999', SEED_ORG_ID);
    await expect(handler.execute(query)).rejects.toThrow('not found');
  });

  it('should use default time range when not provided', async () => {
    const table = makeTable();
    tableRepo.findById.mockResolvedValue(table);
    metricsRepo.getTimeSeries
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const query = new GetDynamoDBCapacityQuery('tbl-001', SEED_ORG_ID);
    await handler.execute(query);

    const calls = metricsRepo.getTimeSeries.mock.calls;
    expect(calls[0][0].startTime).toBeInstanceOf(Date);
    expect(calls[0][0].endTime).toBeInstanceOf(Date);
  });
});

describe('SyncDynamoDBTablesHandler', () => {
  let handler: SyncDynamoDBTablesHandler;
  let tableRepo: ReturnType<typeof createTableRepo>;
  let dynamodbClient: ReturnType<typeof createDynamoDBClient>;

  beforeEach(() => {
    tableRepo = createTableRepo();
    dynamodbClient = createDynamoDBClient();
    handler = new SyncDynamoDBTablesHandler(tableRepo as any, dynamodbClient as any);
  });

  it('should add new tables from remote', async () => {
    dynamodbClient.listTables.mockResolvedValue(['users', 'orders']);
    tableRepo.findByInstance.mockResolvedValue([]);
    dynamodbClient.describeTable.mockResolvedValue({
      TableArn: 'arn:table/users',
      TableStatus: 'ACTIVE',
      BillingModeSummary: { BillingMode: 'PAY_PER_REQUEST' },
      ItemCount: 100,
      TableSizeBytes: 2048,
      KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
      AttributeDefinitions: [{ AttributeName: 'id', AttributeType: 'S' }],
      GlobalSecondaryIndexes: [],
      LocalSecondaryIndexes: [],
    });
    tableRepo.save.mockResolvedValue(undefined);

    const cmd = new SyncDynamoDBTablesCommand('inst-001', SEED_ORG_ID, 'us-east-1');
    const result = await handler.execute(cmd);

    expect(result.synced).toBe(2);
    expect(result.added).toBe(2);
    expect(result.removed).toBe(0);
    expect(tableRepo.save).toHaveBeenCalledTimes(2);
  });

  it('should remove stale tables not in remote', async () => {
    dynamodbClient.listTables.mockResolvedValue([]);
    const existingTable = makeTable({ region: 'us-east-1' });
    tableRepo.findByInstance.mockResolvedValue([existingTable]);

    const cmd = new SyncDynamoDBTablesCommand('inst-001', SEED_ORG_ID, 'us-east-1');
    const result = await handler.execute(cmd);

    expect(result.removed).toBe(1);
    expect(tableRepo.softDelete).toHaveBeenCalledWith('tbl-001');
  });

  it('should not remove deregistered tables from different regions', async () => {
    dynamodbClient.listTables.mockResolvedValue([]);
    const otherRegionTable = makeTable({ region: 'eu-west-1' });
    tableRepo.findByInstance.mockResolvedValue([otherRegionTable]);

    const cmd = new SyncDynamoDBTablesCommand('inst-001', SEED_ORG_ID, 'us-east-1');
    const result = await handler.execute(cmd);

    expect(result.removed).toBe(0);
  });

  it('should keep existing tables that exist remotely', async () => {
    dynamodbClient.listTables.mockResolvedValue(['users']);
    const existingTable = makeTable({ region: 'us-east-1', name: 'users' });
    tableRepo.findByInstance.mockResolvedValue([existingTable]);

    const cmd = new SyncDynamoDBTablesCommand('inst-001', SEED_ORG_ID, 'us-east-1');
    const result = await handler.execute(cmd);

    expect(result.added).toBe(0);
    expect(result.removed).toBe(0);
    expect(tableRepo.save).not.toHaveBeenCalled();
  });
});

describe('CollectDynamoDBMetricsHandler', () => {
  let handler: CollectDynamoDBMetricsHandler;
  let tableRepo: ReturnType<typeof createTableRepo>;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;
  let cwClient: ReturnType<typeof createCloudWatchClient>;

  beforeEach(() => {
    tableRepo = createTableRepo();
    metricsRepo = createMetricsRepo();
    cwClient = createCloudWatchClient();
    handler = new CollectDynamoDBMetricsHandler(
      tableRepo as any,
      metricsRepo as any,
      cwClient as any,
    );
  });

  it('should collect and insert metrics for all tables', async () => {
    const tables = [makeTable()];
    tableRepo.findByInstance.mockResolvedValue(tables);
    cwClient.getTableMetrics.mockResolvedValue([
      { timestamp: new Date(), tableName: 'users', metricName: 'ConsumedReadCapacityUnits', value: 50, stat: 'Sum' },
    ]);
    metricsRepo.insertBatch.mockResolvedValue(undefined);

    const cmd = new CollectDynamoDBMetricsCommand('inst-001', SEED_ORG_ID, 'us-east-1');
    const result = await handler.execute(cmd);

    expect(result).toBe(1);
    expect(metricsRepo.insertBatch).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          organizationId: SEED_ORG_ID,
          tableName: 'users',
          metricName: 'db.dynamodb.consumed_read_capacity_units',
          metricValue: 50,
        }),
      ]),
    );
  });

  it('should filter by tableNames when provided', async () => {
    const tables = [makeTable({ name: 'users' }), makeTable({ id: 'tbl-002', name: 'orders' })];
    tableRepo.findByInstance.mockResolvedValue(tables);
    cwClient.getTableMetrics.mockResolvedValue([]);

    const cmd = new CollectDynamoDBMetricsCommand('inst-001', SEED_ORG_ID, 'us-east-1', ['users']);
    await handler.execute(cmd);

    expect(cwClient.getTableMetrics).toHaveBeenCalledWith(
      expect.anything(),
      ['users'],
      expect.anything(),
      expect.anything(),
      expect.anything(),
    );
  });

  it('should return 0 when no tables found', async () => {
    tableRepo.findByInstance.mockResolvedValue([]);

    const cmd = new CollectDynamoDBMetricsCommand('inst-001', SEED_ORG_ID, 'us-east-1');
    const result = await handler.execute(cmd);

    expect(result).toBe(0);
    expect(metricsRepo.insertBatch).not.toHaveBeenCalled();
  });

  it('should not insert when no data points', async () => {
    tableRepo.findByInstance.mockResolvedValue([makeTable()]);
    cwClient.getTableMetrics.mockResolvedValue([]);

    const cmd = new CollectDynamoDBMetricsCommand('inst-001', SEED_ORG_ID, 'us-east-1');
    const result = await handler.execute(cmd);

    expect(result).toBe(0);
    expect(metricsRepo.insertBatch).not.toHaveBeenCalled();
  });
});

describe('CollectDynamoDBMetadataHandler', () => {
  let handler: CollectDynamoDBMetadataHandler;
  let tableRepo: ReturnType<typeof createTableRepo>;
  let metadataRepo: ReturnType<typeof createMetadataRepo>;
  let dynamodbClient: ReturnType<typeof createDynamoDBClient>;

  beforeEach(() => {
    tableRepo = createTableRepo();
    metadataRepo = createMetadataRepo();
    dynamodbClient = createDynamoDBClient();
    handler = new CollectDynamoDBMetadataHandler(
      tableRepo as any,
      metadataRepo as any,
      dynamodbClient as any,
    );
  });

  it('should collect metadata and insert snapshot', async () => {
    const table = makeTable();
    tableRepo.findByInstanceAndName.mockResolvedValue(table);
    dynamodbClient.describeTable.mockResolvedValue({
      TableArn: 'arn:table/users',
      TableStatus: 'ACTIVE',
      BillingModeSummary: { BillingMode: 'PAY_PER_REQUEST' },
      ItemCount: 2000,
      TableSizeBytes: 4096,
      KeySchema: [],
      AttributeDefinitions: [],
      GlobalSecondaryIndexes: [],
      Replicas: [],
      StreamSpecification: { StreamEnabled: true },
      LatestStreamArn: 'arn:stream',
      SSEDescription: { Status: 'ENABLED' },
      TableClassSummary: { TableClass: 'STANDARD' },
    });
    dynamodbClient.describeContinuousBackups.mockResolvedValue({
      PointInTimeRecoveryDescription: { PointInTimeRecoveryStatus: 'ENABLED' },
    });
    dynamodbClient.describeTimeToLive.mockResolvedValue({
      TimeToLiveStatus: 'ENABLED',
      AttributeName: 'expires',
    });
    dynamodbClient.describeTableReplicaAutoScaling.mockResolvedValue({});
    dynamodbClient.listTags.mockResolvedValue([{ Key: 'env', Value: 'prod' }]);
    metadataRepo.insertSnapshot.mockResolvedValue(undefined);

    const cmd = new CollectDynamoDBMetadataCommand('inst-001', SEED_ORG_ID, 'us-east-1', 'users');
    await handler.execute(cmd);

    expect(table.updateFromAws).toHaveBeenCalled();
    expect(tableRepo.save).toHaveBeenCalledWith(table);
    expect(metadataRepo.insertSnapshot).toHaveBeenCalledWith(
      expect.objectContaining({
        tableName: 'users',
        organizationId: SEED_ORG_ID,
        pointInTimeRecovery: true,
        ttlEnabled: true,
        sseEnabled: true,
      }),
    );
  });

  it('should return early when describeTable returns null', async () => {
    dynamodbClient.describeTable.mockResolvedValue(null);

    const cmd = new CollectDynamoDBMetadataCommand('inst-001', SEED_ORG_ID, 'us-east-1', 'users');
    await handler.execute(cmd);

    expect(metadataRepo.insertSnapshot).not.toHaveBeenCalled();
  });

  it('should still insert snapshot when no existing table in repo', async () => {
    tableRepo.findByInstanceAndName.mockResolvedValue(null);
    dynamodbClient.describeTable.mockResolvedValue({
      TableArn: 'arn:table/x',
      TableStatus: 'ACTIVE',
      KeySchema: [],
      AttributeDefinitions: [],
    });
    dynamodbClient.describeContinuousBackups.mockResolvedValue(null);
    dynamodbClient.describeTimeToLive.mockResolvedValue(null);
    dynamodbClient.describeTableReplicaAutoScaling.mockResolvedValue(null);
    dynamodbClient.listTags.mockResolvedValue(null);
    metadataRepo.insertSnapshot.mockResolvedValue(undefined);

    const cmd = new CollectDynamoDBMetadataCommand('inst-001', SEED_ORG_ID, 'us-east-1', 'x');
    await handler.execute(cmd);

    expect(tableRepo.save).not.toHaveBeenCalled();
    expect(metadataRepo.insertSnapshot).toHaveBeenCalled();
  });
});

describe('CreateDynamoDBAlertRuleHandler', () => {
  let handler: CreateDynamoDBAlertRuleHandler;
  let alertRepo: ReturnType<typeof createAlertRepo>;

  beforeEach(() => {
    alertRepo = createAlertRepo();
    handler = new CreateDynamoDBAlertRuleHandler(alertRepo as any);
  });

  it('should create alert rule and save', async () => {
    const savedRule = { id: 'rule-001', name: 'high-cpu' };
    alertRepo.save.mockResolvedValue(savedRule);

    const cmd = new CreateDynamoDBAlertRuleCommand(
      'high-cpu', 'CPU alert', 'tbl-001', 'threshold', 'ConsumedReadCapacityUnits',
      'gt', 80, 300, 'warning', [], {}, {}, SEED_ORG_ID, 'ws-1', 'ten-1',
    );

    const result = await handler.execute(cmd);

    expect(alertRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'high-cpu' }),
    );
    expect(result).toEqual(savedRule);
  });
});

describe('EvaluateDynamoDBAlertsHandler', () => {
  let handler: EvaluateDynamoDBAlertsHandler;
  let alertRepo: ReturnType<typeof createAlertRepo>;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;
  let tableRepo: ReturnType<typeof createTableRepo>;

  beforeEach(() => {
    alertRepo = createAlertRepo();
    metricsRepo = createMetricsRepo();
    tableRepo = createTableRepo();
    handler = new EvaluateDynamoDBAlertsHandler(
      alertRepo as any,
      metricsRepo as any,
      tableRepo as any,
    );
  });

  it('should evaluate rules and count triggered', async () => {
    const rule = {
      name: 'test-rule',
      tableId: 'tbl-001',
      metricName: 'ConsumedReadCapacityUnits',
      durationSeconds: 300,
      evaluate: jest.fn().mockReturnValue(true),
    };
    alertRepo.findActiveRules.mockResolvedValue([rule]);
    tableRepo.findById.mockResolvedValue(makeTable());
    metricsRepo.getTimeSeries.mockResolvedValue([{ value: 100 }]);
    alertRepo.save.mockResolvedValue(undefined);

    const cmd = new EvaluateDynamoDBAlertsCommand(SEED_ORG_ID);
    const result = await handler.execute(cmd);

    expect(result.evaluated).toBe(1);
    expect(result.triggered).toBe(1);
  });

  it('should skip rules with no table', async () => {
    const rule = { name: 'r1', tableId: 'tbl-001', metricName: 'cpu', durationSeconds: 60, evaluate: jest.fn() };
    alertRepo.findActiveRules.mockResolvedValue([rule]);
    tableRepo.findById.mockResolvedValue(null);

    const cmd = new EvaluateDynamoDBAlertsCommand(SEED_ORG_ID);
    const result = await handler.execute(cmd);

    expect(result.evaluated).toBe(1);
    expect(result.triggered).toBe(0);
    expect(rule.evaluate).not.toHaveBeenCalled();
  });

  it('should skip rules with no metrics', async () => {
    const rule = { name: 'r1', tableId: 'tbl-001', metricName: 'cpu', durationSeconds: 60, evaluate: jest.fn() };
    alertRepo.findActiveRules.mockResolvedValue([rule]);
    tableRepo.findById.mockResolvedValue(makeTable());
    metricsRepo.getTimeSeries.mockResolvedValue([]);

    const cmd = new EvaluateDynamoDBAlertsCommand(SEED_ORG_ID);
    const result = await handler.execute(cmd);

    expect(result.triggered).toBe(0);
  });

  it('should continue on error evaluating single rule', async () => {
    const rule = { name: 'bad-rule', tableId: 'tbl-001', metricName: 'cpu', durationSeconds: 60, evaluate: jest.fn() };
    alertRepo.findActiveRules.mockResolvedValue([rule]);
    tableRepo.findById.mockRejectedValue(new Error('db error'));

    const cmd = new EvaluateDynamoDBAlertsCommand(SEED_ORG_ID);
    const result = await handler.execute(cmd);

    expect(result.evaluated).toBe(1);
    expect(result.triggered).toBe(0);
  });

  it('should handle no active rules', async () => {
    alertRepo.findActiveRules.mockResolvedValue([]);

    const cmd = new EvaluateDynamoDBAlertsCommand(SEED_ORG_ID);
    const result = await handler.execute(cmd);

    expect(result.evaluated).toBe(0);
    expect(result.triggered).toBe(0);
  });
});

describe('GetDynamoDBAlertsHandler', () => {
  let handler: GetDynamoDBAlertsHandler;
  let alertRepo: ReturnType<typeof createAlertRepo>;

  beforeEach(() => {
    alertRepo = createAlertRepo();
    handler = new GetDynamoDBAlertsHandler(alertRepo as any);
  });

  it('should return mapped alert rules', async () => {
    const rule = {
      id: 'rule-001',
      name: 'high-cpu',
      description: 'CPU alert',
      ruleType: 'threshold',
      metricName: 'cpu',
      operator: 'gt',
      threshold: 80,
      durationSeconds: 300,
      state: 'firing',
      severity: 'warning',
      enabled: true,
      lastTriggeredAt: new Date(),
      evaluationCount: 10,
      triggerCount: 2,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    alertRepo.findByTable.mockResolvedValue([rule]);

    const query = new GetDynamoDBAlertsQuery('tbl-001', SEED_ORG_ID);
    const result = await handler.execute(query);

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(
      expect.objectContaining({
        id: 'rule-001',
        name: 'high-cpu',
        state: 'firing',
        evaluationCount: 10,
        triggerCount: 2,
      }),
    );
  });

  it('should return empty when no rules found', async () => {
    alertRepo.findByTable.mockResolvedValue([]);

    const query = new GetDynamoDBAlertsQuery('tbl-001', SEED_ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual([]);
  });
});

describe('CollectContributorInsightsCommand', () => {
  it('should hold all fields', () => {
    const cmd = new CollectContributorInsightsCommand('inst-001', SEED_ORG_ID, 'us-east-1', 'users', 'AKID', 'secret', 'arn:role');
    expect(cmd.instanceId).toBe('inst-001');
    expect(cmd.organizationId).toBe(SEED_ORG_ID);
    expect(cmd.region).toBe('us-east-1');
    expect(cmd.tableName).toBe('users');
    expect(cmd.accessKeyId).toBe('AKID');
    expect(cmd.secretAccessKey).toBe('secret');
    expect(cmd.roleArn).toBe('arn:role');
  });

  it('should hold fields without optional params', () => {
    const cmd = new CollectContributorInsightsCommand('inst-001', SEED_ORG_ID, 'us-east-1', 'users');
    expect(cmd.accessKeyId).toBeUndefined();
    expect(cmd.secretAccessKey).toBeUndefined();
    expect(cmd.roleArn).toBeUndefined();
  });
});

describe('CollectDAXMetricsCommand', () => {
  it('should hold all fields', () => {
    const cmd = new CollectDAXMetricsCommand('inst-001', SEED_ORG_ID, 'us-east-1', 'my-dax-cluster', 'AKID', 'secret', 'arn:role');
    expect(cmd.instanceId).toBe('inst-001');
    expect(cmd.organizationId).toBe(SEED_ORG_ID);
    expect(cmd.region).toBe('us-east-1');
    expect(cmd.clusterName).toBe('my-dax-cluster');
    expect(cmd.accessKeyId).toBe('AKID');
  });

  it('should hold fields without optional params', () => {
    const cmd = new CollectDAXMetricsCommand('inst-001', SEED_ORG_ID, 'eu-west-1');
    expect(cmd.clusterName).toBeUndefined();
    expect(cmd.accessKeyId).toBeUndefined();
  });
});

describe('GetDAXClusterMetricsQuery', () => {
  it('should hold all fields', () => {
    const start = new Date('2026-01-01');
    const end = new Date('2026-01-02');
    const query = new GetDAXClusterMetricsQuery('my-dax', SEED_ORG_ID, start, end, ['CPUUtilization']);
    expect(query.clusterName).toBe('my-dax');
    expect(query.organizationId).toBe(SEED_ORG_ID);
    expect(query.startTime).toBe(start);
    expect(query.endTime).toBe(end);
    expect(query.metricNames).toEqual(['CPUUtilization']);
  });

  it('should hold fields without optional metricNames', () => {
    const query = new GetDAXClusterMetricsQuery('cluster', SEED_ORG_ID, new Date(), new Date());
    expect(query.metricNames).toBeUndefined();
  });
});

describe('GetDAXClustersQuery', () => {
  it('should hold required fields', () => {
    const query = new GetDAXClustersQuery(SEED_ORG_ID, 'inst-001');
    expect(query.organizationId).toBe(SEED_ORG_ID);
    expect(query.instanceId).toBe('inst-001');
  });

  it('should hold fields without optional instanceId', () => {
    const query = new GetDAXClustersQuery(SEED_ORG_ID);
    expect(query.instanceId).toBeUndefined();
  });
});

describe('GetDynamoDBAccountLimitsQuery', () => {
  it('should hold all fields', () => {
    const start = new Date('2026-01-01');
    const end = new Date('2026-01-02');
    const query = new GetDynamoDBAccountLimitsQuery(SEED_ORG_ID, 'inst-001', 'us-east-1', start, end);
    expect(query.organizationId).toBe(SEED_ORG_ID);
    expect(query.instanceId).toBe('inst-001');
    expect(query.region).toBe('us-east-1');
    expect(query.startTime).toBe(start);
    expect(query.endTime).toBe(end);
  });

  it('should hold fields without optional dates', () => {
    const query = new GetDynamoDBAccountLimitsQuery(SEED_ORG_ID, 'inst-001', 'us-east-1');
    expect(query.startTime).toBeUndefined();
    expect(query.endTime).toBeUndefined();
  });
});

describe('GetDynamoDBContributorInsightsQuery', () => {
  it('should hold all fields', () => {
    const query = new GetDynamoDBContributorInsightsQuery('tbl-001', SEED_ORG_ID, 'ACCESSED', 50);
    expect(query.tableId).toBe('tbl-001');
    expect(query.organizationId).toBe(SEED_ORG_ID);
    expect(query.insightType).toBe('ACCESSED');
    expect(query.limit).toBe(50);
  });

  it('should hold fields without optional params', () => {
    const query = new GetDynamoDBContributorInsightsQuery('tbl-001', SEED_ORG_ID);
    expect(query.insightType).toBeUndefined();
    expect(query.limit).toBeUndefined();
  });

  it('should accept THROTTLED insight type', () => {
    const query = new GetDynamoDBContributorInsightsQuery('tbl-001', SEED_ORG_ID, 'THROTTLED');
    expect(query.insightType).toBe('THROTTLED');
  });
});

describe('GetDynamoDBGlobalTableQuery', () => {
  it('should hold all fields', () => {
    const start = new Date('2026-01-01');
    const end = new Date('2026-01-02');
    const query = new GetDynamoDBGlobalTableQuery('tbl-001', SEED_ORG_ID, start, end);
    expect(query.tableId).toBe('tbl-001');
    expect(query.organizationId).toBe(SEED_ORG_ID);
    expect(query.startTime).toBe(start);
    expect(query.endTime).toBe(end);
  });

  it('should hold fields without optional dates', () => {
    const query = new GetDynamoDBGlobalTableQuery('tbl-001', SEED_ORG_ID);
    expect(query.startTime).toBeUndefined();
    expect(query.endTime).toBeUndefined();
  });
});

describe('GetDynamoDBStreamsQuery', () => {
  it('should hold all fields', () => {
    const start = new Date('2026-01-01');
    const end = new Date('2026-01-02');
    const query = new GetDynamoDBStreamsQuery('tbl-001', SEED_ORG_ID, start, end);
    expect(query.tableId).toBe('tbl-001');
    expect(query.organizationId).toBe(SEED_ORG_ID);
    expect(query.startTime).toBe(start);
    expect(query.endTime).toBe(end);
  });

  it('should hold fields without optional dates', () => {
    const query = new GetDynamoDBStreamsQuery('tbl-001', SEED_ORG_ID);
    expect(query.startTime).toBeUndefined();
    expect(query.endTime).toBeUndefined();
  });
});

describe('Commands index exports', () => {
  it('should export all command classes', async () => {
    const index = await import('../application/commands/index');
    expect(index.SyncDynamoDBTablesCommand).toBeDefined();
    expect(index.CollectDynamoDBMetricsCommand).toBeDefined();
    expect(index.CollectDynamoDBMetadataCommand).toBeDefined();
    expect(index.CollectContributorInsightsCommand).toBeDefined();
    expect(index.CollectDAXMetricsCommand).toBeDefined();
    expect(index.CreateDynamoDBAlertRuleCommand).toBeDefined();
    expect(index.EvaluateDynamoDBAlertsCommand).toBeDefined();
  });
});

describe('Handlers index exports', () => {
  it('should export handlers and re-export commands and queries', async () => {
    const index = await import('../application/handlers/index');
    expect(index.SyncDynamoDBTablesHandler).toBeDefined();
    expect(index.CollectDynamoDBMetricsHandler).toBeDefined();
    expect(index.CollectDynamoDBMetadataHandler).toBeDefined();
    expect(index.EvaluateDynamoDBAlertsHandler).toBeDefined();
    expect(index.CreateDynamoDBAlertRuleHandler).toBeDefined();
    expect(index.GetDynamoDBTablesQuery).toBeDefined();
    expect(index.GetDynamoDBTableDetailQuery).toBeDefined();
    expect(index.GetDAXClustersQuery).toBeDefined();
    expect(index.GetDAXClusterMetricsQuery).toBeDefined();
    expect(index.GetDynamoDBAccountLimitsQuery).toBeDefined();
    expect(index.SyncDynamoDBTablesCommand).toBeDefined();
    expect(index.CollectContributorInsightsCommand).toBeDefined();
    expect(index.CollectDAXMetricsCommand).toBeDefined();
  });
});

describe('Queries index exports', () => {
  it('should export all query classes', async () => {
    const index = await import('../application/queries/index');
    expect(index.GetDynamoDBTablesQuery).toBeDefined();
    expect(index.GetDynamoDBTableDetailQuery).toBeDefined();
    expect(index.GetDynamoDBTableMetricsQuery).toBeDefined();
    expect(index.GetDynamoDBIndexMetricsQuery).toBeDefined();
    expect(index.GetDynamoDBGlobalTableQuery).toBeDefined();
    expect(index.GetDynamoDBStreamsQuery).toBeDefined();
    expect(index.GetDynamoDBCapacityQuery).toBeDefined();
    expect(index.GetDynamoDBContributorInsightsQuery).toBeDefined();
    expect(index.GetDynamoDBAlertsQuery).toBeDefined();
    expect(index.GetDAXClustersQuery).toBeDefined();
    expect(index.GetDAXClusterMetricsQuery).toBeDefined();
    expect(index.GetDynamoDBAccountLimitsQuery).toBeDefined();
  });
});
