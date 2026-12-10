import { AwsCredential } from '../db-aws-rds-postgresql/domain/entities/aws-credential.entity';
import { RdsPostgresqlInstance } from '../db-aws-rds-postgresql/domain/entities/rds-postgresql-instance.entity';
import { GetCredentialsHandler } from '../db-aws-rds-postgresql/application/queries/handlers/get-credentials.handler';
import { GetCredentialsQuery } from '../db-aws-rds-postgresql/application/queries/get-credentials.query';
import { GetCredentialByIdHandler } from '../db-aws-rds-postgresql/application/queries/handlers/get-credential-by-id.handler';
import { GetCredentialByIdQuery } from '../db-aws-rds-postgresql/application/queries/get-credential-by-id.query';
import { GetInstancesHandler } from '../db-aws-rds-postgresql/application/queries/handlers/get-instances.handler';
import { GetInstancesQuery } from '../db-aws-rds-postgresql/application/queries/get-instances.query';
import { GetInstanceByIdHandler } from '../db-aws-rds-postgresql/application/queries/handlers/get-instance-by-id.handler';
import { GetInstanceByIdQuery } from '../db-aws-rds-postgresql/application/queries/get-instance-by-id.query';
import { DiscoverInstancesHandler } from '../db-aws-rds-postgresql/application/queries/handlers/discover-instances.handler';
import { DiscoverInstancesQuery } from '../db-aws-rds-postgresql/application/queries/discover-instances.query';
import { GetReplicasHandler } from '../db-aws-rds-postgresql/application/queries/handlers/get-replicas.handler';
import { GetReplicasQuery } from '../db-aws-rds-postgresql/application/queries/get-replicas.query';
import { GetMetricsHandler } from '../db-aws-rds-postgresql/application/queries/handlers/get-metrics.handler';
import { GetMetricsQuery } from '../db-aws-rds-postgresql/application/queries/get-metrics.query';
import { GetQueriesHandler } from '../db-aws-rds-postgresql/application/queries/handlers/get-queries.handler';
import { GetQueriesQuery } from '../db-aws-rds-postgresql/application/queries/get-queries.query';
import { GetSlowQueriesHandler } from '../db-aws-rds-postgresql/application/queries/handlers/get-slow-queries.handler';
import { GetSlowQueriesQuery } from '../db-aws-rds-postgresql/application/queries/get-slow-queries.query';
import { GetEventsHandler } from '../db-aws-rds-postgresql/application/queries/handlers/get-events.handler';
import { GetEventsQuery } from '../db-aws-rds-postgresql/application/queries/get-events.query';
import { GetPerformanceInsightsHandler } from '../db-aws-rds-postgresql/application/queries/handlers/get-performance-insights.handler';
import { GetPerformanceInsightsQuery } from '../db-aws-rds-postgresql/application/queries/get-performance-insights.query';
import { GetOverviewHandler } from '../db-aws-rds-postgresql/application/queries/handlers/get-overview.handler';
import { GetOverviewQuery } from '../db-aws-rds-postgresql/application/queries/get-overview.query';
import { NotFoundException } from '@nestjs/common';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

function makeCredential(overrides: Record<string, unknown> = {}): AwsCredential {
  return AwsCredential.register({
    organizationId: SEED_ORG_ID,
    credentialName: 'Test Cred',
    awsRegion: 'us-east-1',
    accessKeyId: '***REDACTED-AWS-KEY***',
    encryptedSecretAccessKey: 'enc:secret',
    ...overrides,
  });
}

function makeInstance(overrides: Record<string, unknown> = {}): RdsPostgresqlInstance {
  return RdsPostgresqlInstance.register({
    organizationId: SEED_ORG_ID,
    credentialId: 'cred-1',
    dbInstanceIdentifier: 'test-db',
    dbInstanceArn: 'arn:aws:rds:us-east-1:123:db:test-db',
    engine: 'postgres',
    ...overrides,
  });
}

describe('GetCredentialsHandler', () => {
  let handler: GetCredentialsHandler;
  const mockCredRepo = { findByOrganization: jest.fn() };

  beforeEach(() => {
    handler = new GetCredentialsHandler(mockCredRepo as any);
    jest.clearAllMocks();
  });

  it('should return paginated credentials with masked keys', async () => {
    const cred1 = makeCredential({ accessKeyId: 'AKIA1234567890' });
    const cred2 = makeCredential({ accessKeyId: 'AKXX9876543210', credentialName: 'Cred2' });
    mockCredRepo.findByOrganization.mockResolvedValue([cred1, cred2]);

    const result = await handler.execute(new GetCredentialsQuery(SEED_ORG_ID, 1, 10));

    expect(result.credentials).toHaveLength(2);
    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(10);
    expect(result.totalPages).toBe(1);
    expect(result.credentials[0].accessKeyId).toBe('AKIA****');
    expect(result.credentials[0].encryptedSecretKey).toBeUndefined();
  });

  it('should handle null accessKeyId', async () => {
    const cred = makeCredential();
    cred.accessKeyId = '' as any;
    mockCredRepo.findByOrganization.mockResolvedValue([cred]);

    const result = await handler.execute(new GetCredentialsQuery(SEED_ORG_ID));

    expect(result.credentials[0].accessKeyId).toBeNull();
  });

  it('should use default pagination', async () => {
    mockCredRepo.findByOrganization.mockResolvedValue([]);

    const result = await handler.execute(new GetCredentialsQuery(SEED_ORG_ID));

    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.totalPages).toBe(0);
  });

  it('should paginate correctly', async () => {
    const creds = Array.from({ length: 25 }, (_, i) => makeCredential({ credentialName: `Cred${i}` }));
    mockCredRepo.findByOrganization.mockResolvedValue(creds);

    const result = await handler.execute(new GetCredentialsQuery(SEED_ORG_ID, 2, 10));

    expect(result.credentials).toHaveLength(10);
    expect(result.total).toBe(25);
    expect(result.totalPages).toBe(3);
  });
});

describe('GetCredentialByIdHandler', () => {
  let handler: GetCredentialByIdHandler;
  const mockCredRepo = { findById: jest.fn() };

  beforeEach(() => {
    handler = new GetCredentialByIdHandler(mockCredRepo as any);
    jest.clearAllMocks();
  });

  it('should return credential with masked key', async () => {
    const cred = makeCredential({ accessKeyId: 'AKIA1234567890' });
    mockCredRepo.findById.mockResolvedValue(cred);

    const result = await handler.execute(new GetCredentialByIdQuery('cred-1', SEED_ORG_ID));

    expect(result.id).toBe(cred.id);
    expect(result.accessKeyId).toBe('AKIA****');
    expect(result.encryptedSecretKey).toBeUndefined();
    expect(result.credentialName).toBe('Test Cred');
  });

  it('should throw NotFoundException if not found', async () => {
    mockCredRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new GetCredentialByIdQuery('cred-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException if org mismatch', async () => {
    mockCredRepo.findById.mockResolvedValue(makeCredential({ organizationId: 'other' }));

    await expect(handler.execute(new GetCredentialByIdQuery('cred-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should handle null accessKeyId', async () => {
    const cred = makeCredential();
    cred.accessKeyId = '' as any;
    mockCredRepo.findById.mockResolvedValue(cred);

    const result = await handler.execute(new GetCredentialByIdQuery('cred-1', SEED_ORG_ID));

    expect(result.accessKeyId).toBeNull();
  });
});

describe('GetInstancesHandler', () => {
  let handler: GetInstancesHandler;
  const mockInstanceRepo = { findByOrganization: jest.fn() };

  beforeEach(() => {
    handler = new GetInstancesHandler(mockInstanceRepo as any);
    jest.clearAllMocks();
  });

  it('should filter by region (availabilityZone prefix matching)', async () => {
    const inst1 = makeInstance({ dbInstanceIdentifier: 'test-db', availabilityZone: 'us-east-1a' });
    const inst2 = makeInstance({ dbInstanceIdentifier: 'test-db-2', availabilityZone: 'us-west-2b' });
    mockInstanceRepo.findByOrganization.mockResolvedValue([inst1, inst2]);

    const result = await handler.execute(new GetInstancesQuery(SEED_ORG_ID, undefined, undefined, 'us-east-1', 1, 10));

    expect(result.instances).toHaveLength(1);
    expect(result.total).toBe(1);
  });

  it('should filter by status', async () => {
    const inst1 = makeInstance();
    inst1.dbInstanceStatus = 'available';
    const inst2 = makeInstance({ dbInstanceIdentifier: 'test-db-2' });
    inst2.dbInstanceStatus = 'stopped';
    mockInstanceRepo.findByOrganization.mockResolvedValue([inst1, inst2]);

    const result = await handler.execute(new GetInstancesQuery(SEED_ORG_ID, 'available'));

    expect(result.instances).toHaveLength(1);
    expect(result.instances[0].dbInstanceStatus).toBe('available');
  });

  it('should filter by engine version', async () => {
    const inst1 = makeInstance();
    inst1.engineVersion = '15.4';
    const inst2 = makeInstance({ dbInstanceIdentifier: 'test-db-2' });
    inst2.engineVersion = '14.9';
    mockInstanceRepo.findByOrganization.mockResolvedValue([inst1, inst2]);

    const result = await handler.execute(new GetInstancesQuery(SEED_ORG_ID, undefined, '15.4'));

    expect(result.instances).toHaveLength(1);
  });

  it('should return empty when no instances', async () => {
    mockInstanceRepo.findByOrganization.mockResolvedValue([]);

    const result = await handler.execute(new GetInstancesQuery(SEED_ORG_ID));

    expect(result.instances).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.totalPages).toBe(0);
  });

  it('should paginate correctly', async () => {
    const insts = Array.from({ length: 25 }, (_, i) => makeInstance({ dbInstanceIdentifier: `db-${i}` }));
    mockInstanceRepo.findByOrganization.mockResolvedValue(insts);

    const result = await handler.execute(new GetInstancesQuery(SEED_ORG_ID, undefined, undefined, undefined, 2, 10));

    expect(result.instances).toHaveLength(10);
    expect(result.totalPages).toBe(3);
  });
});

describe('GetInstanceByIdHandler', () => {
  let handler: GetInstanceByIdHandler;
  const mockInstanceRepo = { findById: jest.fn() };
  const mockMetricsRepo = { getLatestMetrics: jest.fn() };

  beforeEach(() => {
    handler = new GetInstanceByIdHandler(mockInstanceRepo as any, mockMetricsRepo as any);
    jest.clearAllMocks();
  });

  it('should return instance with computed metrics', async () => {
    const inst = makeInstance({ allocatedStorage: 100 });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockMetricsRepo.getLatestMetrics.mockResolvedValue([
      { metricName: 'CPUUtilization', value: 45.5 },
      { metricName: 'DatabaseConnections', value: 50 },
      { metricName: 'FreeStorageSpace', value: 53687091200 },
      { metricName: 'MaximumUsedTransactionIDs', value: 100000 },
    ]);

    const result = await handler.execute(new GetInstanceByIdQuery('inst-1', SEED_ORG_ID));

    expect(result.id).toBe(inst.id);
    expect(result.computed.cpuUtilizationPct).toBe(45.5);
    expect(result.computed.storageUtilizationPct).toBe(50);
    expect(result.computed.connectionUtilizationPct).toBe(50);
  });

  it('should return null computed values when no metrics', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockMetricsRepo.getLatestMetrics.mockResolvedValue([]);

    const result = await handler.execute(new GetInstanceByIdQuery('inst-1', SEED_ORG_ID));

    expect(result.computed.cpuUtilizationPct).toBeNull();
    expect(result.computed.storageUtilizationPct).toBeNull();
    expect(result.computed.connectionUtilizationPct).toBeNull();
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new GetInstanceByIdQuery('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException if org mismatch', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance({ organizationId: 'other' }));

    await expect(handler.execute(new GetInstanceByIdQuery('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should handle missing allocatedStorage', async () => {
    const inst = makeInstance();
    inst.allocatedStorage = undefined;
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockMetricsRepo.getLatestMetrics.mockResolvedValue([
      { metricName: 'FreeStorageSpace', value: 53687091200 },
    ]);

    const result = await handler.execute(new GetInstanceByIdQuery('inst-1', SEED_ORG_ID));

    expect(result.computed.storageUtilizationPct).toBeNull();
  });
});

describe('DiscoverInstancesHandler', () => {
  let handler: DiscoverInstancesHandler;
  const mockCredRepo = { findById: jest.fn() };
  const mockInstanceRepo = { findByCredentialId: jest.fn() };
  const mockRdsApi = { describeInstances: jest.fn() };
  const mockEncryption = { decrypt: jest.fn() };

  beforeEach(() => {
    handler = new DiscoverInstancesHandler(mockCredRepo as any, mockInstanceRepo as any, mockRdsApi as any, mockEncryption as any);
    jest.clearAllMocks();
  });

  it('should discover instances and filter already registered', async () => {
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeInstances.mockResolvedValue([
      { DBInstanceIdentifier: 'db-1', Engine: 'postgres', EngineVersion: '15.4', DBInstanceClass: 'db.m5.large', DBInstanceStatus: 'available', AllocatedStorage: 100, MultiAZ: false, AvailabilityZone: 'us-east-1a', Endpoint: { Address: 'db-1.xxxxx.rds.amazonaws.com', Port: 5432 }, StorageEncrypted: true, PerformanceInsightsEnabled: true, EnhancedMonitoring: false, ReadReplicaSourceDBInstanceIdentifier: null },
      { DBInstanceIdentifier: 'db-2', Engine: 'postgres', EngineVersion: '15.4', DBInstanceClass: 'db.m5.xlarge', DBInstanceStatus: 'available', AllocatedStorage: 200, MultiAZ: true, AvailabilityZone: 'us-east-1b', Endpoint: { Address: 'db-2.xxxxx.rds.amazonaws.com', Port: 5432 }, StorageEncrypted: false, PerformanceInsightsEnabled: false, EnhancedMonitoring: true, ReadReplicaSourceDBInstanceIdentifier: 'source-db' },
    ]);
    const existing = makeInstance({ dbInstanceIdentifier: 'db-1' });
    mockInstanceRepo.findByCredentialId.mockResolvedValue([existing]);

    const result = await handler.execute(new DiscoverInstancesQuery(SEED_ORG_ID, 'cred-1'));

    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0].dbInstanceIdentifier).toBe('db-2');
    expect(result.candidates[0].isAlreadyRegistered).toBe(false);
    expect(result.totalCandidates).toBe(1);
  });

  it('should throw NotFoundException if credential not found', async () => {
    mockCredRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new DiscoverInstancesQuery(SEED_ORG_ID, 'cred-1'))).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException if credential org mismatch', async () => {
    mockCredRepo.findById.mockResolvedValue(makeCredential({ organizationId: 'other' }));

    await expect(handler.execute(new DiscoverInstancesQuery(SEED_ORG_ID, 'cred-1'))).rejects.toThrow(NotFoundException);
  });

  it('should handle empty AWS results', async () => {
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeInstances.mockResolvedValue([]);
    mockInstanceRepo.findByCredentialId.mockResolvedValue([]);

    const result = await handler.execute(new DiscoverInstancesQuery(SEED_ORG_ID, 'cred-1'));

    expect(result.candidates).toEqual([]);
    expect(result.totalCandidates).toBe(0);
  });

  it('should handle instances without Endpoint', async () => {
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeInstances.mockResolvedValue([
      { DBInstanceIdentifier: 'db-no-endpoint', Engine: 'postgres', EngineVersion: '15.4', DBInstanceClass: 'db.m5.large', DBInstanceStatus: 'creating', AllocatedStorage: 100, MultiAZ: false, AvailabilityZone: 'us-east-1a', StorageEncrypted: false, PerformanceInsightsEnabled: false, ReadReplicaSourceDBInstanceIdentifier: null },
    ]);
    mockInstanceRepo.findByCredentialId.mockResolvedValue([]);

    const result = await handler.execute(new DiscoverInstancesQuery(SEED_ORG_ID, 'cred-1'));

    expect(result.candidates[0].endpointAddress).toBeUndefined();
    expect(result.candidates[0].endpointPort).toBe(5432);
  });
});

describe('GetReplicasHandler', () => {
  let handler: GetReplicasHandler;
  const mockInstanceRepo = { findById: jest.fn(), findByOrganization: jest.fn() };
  const mockMetricsRepo = { getLatestMetrics: jest.fn() };

  beforeEach(() => {
    handler = new GetReplicasHandler(mockInstanceRepo as any, mockMetricsRepo as any);
    jest.clearAllMocks();
  });

  it('should return replicas with lag metrics', async () => {
    const primary = makeInstance({ dbInstanceIdentifier: 'primary-db', readReplicaIdentifiers: ['replica-db'] });
    mockInstanceRepo.findById.mockResolvedValue(primary);
    const replica = makeInstance({ dbInstanceIdentifier: 'replica-db', readReplicaSourceIdentifier: 'primary-db' });
    mockInstanceRepo.findByOrganization.mockResolvedValue([primary, replica]);
    mockMetricsRepo.getLatestMetrics.mockResolvedValue([
      { metricName: 'ReplicaLag', value: 5.2 },
      { metricName: 'OldestReplicationSlotLag', value: 1024 },
    ]);

    const result = await handler.execute(new GetReplicasQuery('inst-1', SEED_ORG_ID));

    expect(result.primaryIdentifier).toBe('primary-db');
    expect(result.replicas).toHaveLength(1);
    expect(result.replicas[0].replicaLag).toBe(5.2);
    expect(result.totalReplicas).toBe(1);
  });

  it('should return empty replicas when no replicas exist', async () => {
    const primary = makeInstance({ dbInstanceIdentifier: 'primary-db' });
    mockInstanceRepo.findById.mockResolvedValue(primary);
    mockInstanceRepo.findByOrganization.mockResolvedValue([primary]);

    const result = await handler.execute(new GetReplicasQuery('inst-1', SEED_ORG_ID));

    expect(result.replicas).toEqual([]);
    expect(result.totalReplicas).toBe(0);
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new GetReplicasQuery('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should handle replicas with no lag metrics', async () => {
    const primary = makeInstance({ dbInstanceIdentifier: 'primary-db' });
    mockInstanceRepo.findById.mockResolvedValue(primary);
    const replica = makeInstance({ dbInstanceIdentifier: 'replica-db', readReplicaSourceIdentifier: 'primary-db' });
    mockInstanceRepo.findByOrganization.mockResolvedValue([primary, replica]);
    mockMetricsRepo.getLatestMetrics.mockResolvedValue([]);

    const result = await handler.execute(new GetReplicasQuery('inst-1', SEED_ORG_ID));

    expect(result.replicas[0].replicaLag).toBeNull();
    expect(result.replicas[0].walLag).toBeNull();
  });
});

describe('GetMetricsHandler', () => {
  let handler: GetMetricsHandler;
  const mockInstanceRepo = { findById: jest.fn() };
  const mockMetricsRepo = { queryMetrics: jest.fn() };

  beforeEach(() => {
    handler = new GetMetricsHandler(mockInstanceRepo as any, mockMetricsRepo as any);
    jest.clearAllMocks();
  });

  it('should return metrics as series', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockMetricsRepo.queryMetrics.mockResolvedValue([
      { metricName: 'CPUUtilization', timestamp: '2025-01-01 00:00:00', value: 50 },
      { metricName: 'CPUUtilization', timestamp: '2025-01-01 00:01:00', value: 55 },
      { metricName: 'DatabaseConnections', timestamp: '2025-01-01 00:00:00', value: 10 },
    ]);

    const result = await handler.execute(new GetMetricsQuery('inst-1', SEED_ORG_ID, ['CPUUtilization', 'DatabaseConnections'], new Date(), new Date()));

    expect(result.series).toHaveLength(2);
    expect(result.series[0].metric_name).toBe('CPUUtilization');
    expect(result.series[0].data).toHaveLength(2);
    expect(result.instance_id).toBe('inst-1');
    expect(result.source).toBe('all');
  });

  it('should use provided source', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance());
    mockMetricsRepo.queryMetrics.mockResolvedValue([]);

    const result = await handler.execute(new GetMetricsQuery('inst-1', SEED_ORG_ID, [], new Date(), new Date(), '1m', 'cloudwatch'));

    expect(result.source).toBe('cloudwatch');
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new GetMetricsQuery('inst-1', SEED_ORG_ID, [], new Date(), new Date()))).rejects.toThrow(NotFoundException);
  });

  it('should return empty series when no data', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance());
    mockMetricsRepo.queryMetrics.mockResolvedValue([]);

    const result = await handler.execute(new GetMetricsQuery('inst-1', SEED_ORG_ID, [], new Date(), new Date()));

    expect(result.series).toEqual([]);
  });
});

describe('GetQueriesHandler', () => {
  let handler: GetQueriesHandler;
  const mockInstanceRepo = { findById: jest.fn() };
  const mockQueriesRepo = { getTopQueries: jest.fn() };

  beforeEach(() => {
    handler = new GetQueriesHandler(mockInstanceRepo as any, mockQueriesRepo as any);
    jest.clearAllMocks();
  });

  it('should return top queries', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);
    const queries = [{ queryId: 'q1', queryText: 'SELECT 1', totalExecTimeMs: 500 }];
    mockQueriesRepo.getTopQueries.mockResolvedValue(queries);

    const result = await handler.execute(new GetQueriesQuery('inst-1', SEED_ORG_ID, 1, 10));

    expect(result.queries).toEqual(queries);
    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(10);
  });

  it('should use default time range', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance());
    mockQueriesRepo.getTopQueries.mockResolvedValue([]);

    await handler.execute(new GetQueriesQuery('inst-1', SEED_ORG_ID));

    const call = mockQueriesRepo.getTopQueries.mock.calls[0][0];
    expect(call.startTime).toBeInstanceOf(Date);
    expect(call.endTime).toBeInstanceOf(Date);
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new GetQueriesQuery('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });
});

describe('GetSlowQueriesHandler', () => {
  let handler: GetSlowQueriesHandler;
  const mockInstanceRepo = { findById: jest.fn() };
  const mockQueriesRepo = { getTopQueries: jest.fn() };

  beforeEach(() => {
    handler = new GetSlowQueriesHandler(mockInstanceRepo as any, mockQueriesRepo as any);
    jest.clearAllMocks();
  });

  it('should return slow queries ordered by mean exec time', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);
    const queries = [{ queryId: 'q1', queryText: 'SELECT * FROM big', meanExecTimeMs: 5000 }];
    mockQueriesRepo.getTopQueries.mockResolvedValue(queries);

    const result = await handler.execute(new GetSlowQueriesQuery('inst-1', SEED_ORG_ID));

    expect(result.slow_queries).toEqual(queries);
    expect(result.total).toBe(1);
    const call = mockQueriesRepo.getTopQueries.mock.calls[0][0];
    expect(call.orderBy).toBe('meanExecTimeMs');
  });

  it('should use default time range', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance());
    mockQueriesRepo.getTopQueries.mockResolvedValue([]);

    await handler.execute(new GetSlowQueriesQuery('inst-1', SEED_ORG_ID));

    const call = mockQueriesRepo.getTopQueries.mock.calls[0][0];
    expect(call.startTime).toBeInstanceOf(Date);
    expect(call.endTime).toBeInstanceOf(Date);
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new GetSlowQueriesQuery('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });
});

describe('GetEventsHandler', () => {
  let handler: GetEventsHandler;
  const mockInstanceRepo = { findById: jest.fn() };
  const mockEventsRepo = { getEvents: jest.fn() };

  beforeEach(() => {
    handler = new GetEventsHandler(mockInstanceRepo as any, mockEventsRepo as any);
    jest.clearAllMocks();
  });

  it('should return events with event category filter', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockEventsRepo.getEvents.mockResolvedValue({ events: [{ message: 'backup' }], total: 1 });

    const result = await handler.execute(new GetEventsQuery('inst-1', SEED_ORG_ID, 'backup', new Date(), new Date(), 1, 10));

    expect(result.events).toHaveLength(1);
    expect(result.total).toBe(1);
    const call = mockEventsRepo.getEvents.mock.calls[0][0];
    expect(call.eventTypes).toEqual(['backup']);
  });

  it('should pass undefined eventTypes when no category', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance());
    mockEventsRepo.getEvents.mockResolvedValue({ events: [], total: 0 });

    await handler.execute(new GetEventsQuery('inst-1', SEED_ORG_ID));

    const call = mockEventsRepo.getEvents.mock.calls[0][0];
    expect(call.eventTypes).toBeUndefined();
  });

  it('should use default time range', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance());
    mockEventsRepo.getEvents.mockResolvedValue({ events: [], total: 0 });

    await handler.execute(new GetEventsQuery('inst-1', SEED_ORG_ID));

    const call = mockEventsRepo.getEvents.mock.calls[0][0];
    expect(call.startTime).toBeInstanceOf(Date);
    expect(call.endTime).toBeInstanceOf(Date);
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new GetEventsQuery('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });
});

describe('GetPerformanceInsightsHandler', () => {
  let handler: GetPerformanceInsightsHandler;
  const mockInstanceRepo = { findById: jest.fn() };
  const mockPiRepo = { queryMetrics: jest.fn(), getTopSQL: jest.fn(), getWaitEvents: jest.fn() };

  beforeEach(() => {
    handler = new GetPerformanceInsightsHandler(mockInstanceRepo as any, mockPiRepo as any);
    jest.clearAllMocks();
  });

  it('should return PI disabled message when not enabled', async () => {
    const inst = makeInstance({ performanceInsightsEnabled: false });
    mockInstanceRepo.findById.mockResolvedValue(inst);

    const result = await handler.execute(new GetPerformanceInsightsQuery('inst-1', SEED_ORG_ID, new Date(), new Date()));

    expect(result.performanceInsightsEnabled).toBe(false);
    expect(result.message).toContain('not enabled');
    expect(result.dbLoad).toEqual([]);
  });

  it('should return PI data when enabled', async () => {
    const inst = makeInstance({ performanceInsightsEnabled: true });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockPiRepo.queryMetrics.mockResolvedValue([{ metric: 'load' }]);
    mockPiRepo.getTopSQL.mockResolvedValue([{ sql: 'SELECT 1' }]);
    mockPiRepo.getWaitEvents.mockResolvedValue([{ event: 'IO' }]);

    const result = await handler.execute(new GetPerformanceInsightsQuery('inst-1', SEED_ORG_ID, new Date(), new Date()));

    expect(result.performanceInsightsEnabled).toBe(true);
    expect(result.dbLoad).toEqual([{ metric: 'load' }]);
    expect(result.topSql).toEqual([{ sql: 'SELECT 1' }]);
    expect(result.waitEvents).toEqual([{ event: 'IO' }]);
    expect(result.loadByDatabase).toBeDefined();
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new GetPerformanceInsightsQuery('inst-1', SEED_ORG_ID, new Date(), new Date()))).rejects.toThrow(NotFoundException);
  });
});

describe('GetOverviewHandler', () => {
  let handler: GetOverviewHandler;
  const mockInstanceRepo = { findByOrganization: jest.fn() };
  const mockMetricsRepo = { getLatestMetrics: jest.fn() };

  beforeEach(() => {
    handler = new GetOverviewHandler(mockInstanceRepo as any, mockMetricsRepo as any);
    jest.clearAllMocks();
  });

  it('should return overview with no instances', async () => {
    mockInstanceRepo.findByOrganization.mockResolvedValue([]);

    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID));

    expect(result.totalInstances).toBe(0);
    expect(result.avgCpuUtilizationPct).toBeNull();
    expect(result.totalConnections).toBe(0);
    expect(result.statusBreakdown).toEqual({});
  });

  it('should return overview with instances and metrics', async () => {
    const inst1 = makeInstance({ dbInstanceIdentifier: 'db-1', allocatedStorage: 100 });
    inst1.dbInstanceStatus = 'available';
    const inst2 = makeInstance({ dbInstanceIdentifier: 'db-2', allocatedStorage: 200 });
    inst2.dbInstanceStatus = 'stopped';
    mockInstanceRepo.findByOrganization.mockResolvedValue([inst1, inst2]);
    mockMetricsRepo.getLatestMetrics
      .mockResolvedValueOnce([
        { metricName: 'CPUUtilization', value: 50 },
        { metricName: 'DatabaseConnections', value: 20 },
        { metricName: 'ReplicaLag', value: 5 },
        { metricName: 'MaximumUsedTransactionIDs', value: 500000 },
        { metricName: 'TransactionLogsDiskUsage', value: 1073741824 },
      ])
      .mockResolvedValueOnce([
        { metricName: 'CPUUtilization', value: 30 },
        { metricName: 'DatabaseConnections', value: 10 },
      ]);

    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID));

    expect(result.totalInstances).toBe(2);
    expect(result.statusBreakdown).toEqual({ available: 1, stopped: 1 });
    expect(result.avgCpuUtilizationPct).toBe(40);
    expect(result.totalConnections).toBe(30);
    expect(result.totalAllocatedStorageGB).toBe(300);
    expect(result.maxTransactionIdUsage).toBe(500000);
    expect(result.totalWalDiskUsageGB).toBeCloseTo(1, 1);
  });

  it('should detect high replica lag', async () => {
    const inst = makeInstance({ dbInstanceIdentifier: 'db-1' });
    mockInstanceRepo.findByOrganization.mockResolvedValue([inst]);
    mockMetricsRepo.getLatestMetrics.mockResolvedValue([
      { metricName: 'ReplicaLag', value: 60 },
    ]);

    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID));

    expect(result.highReplicaLagCount).toBe(1);
  });

  it('should count replicas', async () => {
    const inst1 = makeInstance({ dbInstanceIdentifier: 'db-1', readReplicaSourceIdentifier: 'primary-db' });
    const inst2 = makeInstance({ dbInstanceIdentifier: 'db-2' });
    mockInstanceRepo.findByOrganization.mockResolvedValue([inst1, inst2]);
    mockMetricsRepo.getLatestMetrics.mockResolvedValue([]);

    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID));

    expect(result.replicaCount).toBe(1);
  });

  it('should use provided time range', async () => {
    mockInstanceRepo.findByOrganization.mockResolvedValue([]);
    const start = new Date('2025-01-01');
    const end = new Date('2025-01-02');

    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID, start, end));

    expect(result.timeStart).toBe(start.toISOString());
    expect(result.timeEnd).toBe(end.toISOString());
  });

  it('should use default time range', async () => {
    mockInstanceRepo.findByOrganization.mockResolvedValue([]);

    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID));

    expect(result.timeStart).toBeDefined();
    expect(result.timeEnd).toBeDefined();
  });

  it('should handle maxTransactionIdUsage picking the highest', async () => {
    const inst1 = makeInstance({ dbInstanceIdentifier: 'db-1' });
    const inst2 = makeInstance({ dbInstanceIdentifier: 'db-2' });
    mockInstanceRepo.findByOrganization.mockResolvedValue([inst1, inst2]);
    mockMetricsRepo.getLatestMetrics
      .mockResolvedValueOnce([{ metricName: 'MaximumUsedTransactionIDs', value: 500000 }])
      .mockResolvedValueOnce([{ metricName: 'MaximumUsedTransactionIDs', value: 900000 }]);

    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID));

    expect(result.maxTransactionIdUsage).toBe(900000);
  });

  it('should handle instances without allocatedStorage', async () => {
    const inst = makeInstance();
    inst.allocatedStorage = undefined;
    mockInstanceRepo.findByOrganization.mockResolvedValue([inst]);
    mockMetricsRepo.getLatestMetrics.mockResolvedValue([]);

    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID));

    expect(result.totalAllocatedStorageGB).toBe(0);
  });

  it('should handle null cpu values', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findByOrganization.mockResolvedValue([inst]);
    mockMetricsRepo.getLatestMetrics.mockResolvedValue([
      { metricName: 'DatabaseConnections', value: 10 },
    ]);

    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID));

    expect(result.avgCpuUtilizationPct).toBeNull();
    expect(result.totalConnections).toBe(10);
  });
});
