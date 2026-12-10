import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  CreateCredentialHandler,
  UpdateCredentialHandler,
  DeleteCredentialHandler,
  ValidateCredentialHandler,
  RegisterInstanceHandler,
  UpdateInstanceHandler,
  DeleteInstanceHandler,
  RefreshInstanceMetadataHandler,
  IngestCloudwatchMetricsHandler,
  IngestEnhancedMonitoringHandler,
  IngestPerformanceInsightsHandler,
  IngestRdsEventsHandler,
  IngestSlowQueryLogHandler,
  IngestAgentMetricsHandler,
  GetCredentialsHandler,
  GetCredentialByIdHandler,
  GetInstancesHandler,
  GetInstanceByIdHandler,
  DiscoverInstancesHandler,
  GetReplicasHandler,
  GetMetricsHandler,
  GetQueriesHandler,
  GetSlowQueriesHandler,
  GetEventsHandler,
  GetPerformanceInsightsHandler,
  GetOverviewHandler,
} from '../db-aws-rds-mysql/application/handlers/index';
import {
  CreateCredentialCommand,
  UpdateCredentialCommand,
  DeleteCredentialCommand,
  ValidateCredentialCommand,
  RegisterInstanceCommand,
  UpdateInstanceCommand,
  DeleteInstanceCommand,
  RefreshInstanceMetadataCommand,
  IngestCloudwatchMetricsCommand,
  IngestEnhancedMonitoringCommand,
  IngestPerformanceInsightsCommand,
  IngestRdsEventsCommand,
  IngestSlowQueryLogCommand,
  IngestAgentMetricsCommand,
} from '../db-aws-rds-mysql/application/commands';
import {
  GetCredentialsQuery,
  GetCredentialByIdQuery,
  GetInstancesQuery,
  GetInstanceByIdQuery,
  DiscoverInstancesQuery,
  GetReplicasQuery,
  GetMetricsQuery,
  GetQueriesQuery,
  GetSlowQueriesQuery,
  GetEventsQuery,
  GetPerformanceInsightsQuery,
  GetOverviewQuery,
} from '../db-aws-rds-mysql/application/queries';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

const mockCredential = (overrides: Record<string, any> = {}) => ({
  id: 'cred-001',
  organizationId: SEED_ORG_ID,
  workspaceId: 'ws-001',
  name: 'aws-cred',
  credentialType: 'access_key',
  accessKeyId: '***REDACTED-AWS-KEY***',
  encryptedSecretKey: 'encrypted',
  roleArn: null,
  externalId: null,
  region: 'us-east-1',
  isValid: true,
  lastValidatedAt: new Date(),
  ...overrides,
});

const mockInstance = (overrides: Record<string, any> = {}) => ({
  id: 'inst-001',
  organizationId: SEED_ORG_ID,
  workspaceId: 'ws-001',
  credentialId: 'cred-001',
  dbInstanceIdentifier: 'my-db-instance',
  displayName: 'My DB',
  engine: 'mysql',
  engineVersion: '8.0.35',
  dbInstanceClass: 'db.t3.medium',
  storageType: 'gp3',
  allocatedStorage: 100,
  dbStatus: 'available',
  multiAz: false,
  isReadReplica: false,
  performanceInsightsEnabled: true,
  enhancedMonitoringEnabled: true,
  clusterTopologyId: null,
  ...overrides,
});

describe('CreateCredentialHandler', () => {
  let handler: CreateCredentialHandler;
  let credRepo: any;
  let encryption: any;
  let sts: any;

  beforeEach(() => {
    credRepo = { findByName: jest.fn(), save: jest.fn(), update: jest.fn() };
    encryption = { encrypt: jest.fn().mockReturnValue('enc-secret') };
    sts = { validateCredential: jest.fn() };
    handler = new CreateCredentialHandler(credRepo, encryption, sts);
  });

  it('should create credential with encrypted secret', async () => {
    credRepo.findByName.mockResolvedValue(null);
    credRepo.save.mockResolvedValue({ id: 'cred-new' });
    sts.validateCredential.mockResolvedValue({ valid: true });

    const result = await handler.execute(new CreateCredentialCommand(SEED_ORG_ID, 'aws-cred', 'access_key', 'AKID', 'secret', undefined, undefined, 'us-east-1', 'ws-001'));
    expect(result).toEqual({ id: 'cred-new' });
    expect(encryption.encrypt).toHaveBeenCalledWith('secret');
  });

  it('should throw ConflictException when name exists', async () => {
    credRepo.findByName.mockResolvedValue(mockCredential());
    await expect(handler.execute(new CreateCredentialCommand(SEED_ORG_ID, 'aws-cred', 'access_key'))).rejects.toThrow(ConflictException);
  });

  it('should handle no secretAccessKey', async () => {
    credRepo.findByName.mockResolvedValue(null);
    credRepo.save.mockResolvedValue({ id: 'cred-new' });

    await handler.execute(new CreateCredentialCommand(SEED_ORG_ID, 'cred', 'access_key', 'AKID'));
    const savedEntity = credRepo.save.mock.calls[0][0];
    expect(savedEntity.encryptedSecretKey).toBeUndefined();
  });

  it('should validate in background', async () => {
    credRepo.findByName.mockResolvedValue(null);
    credRepo.save.mockResolvedValue({ id: 'cred-new', organizationId: SEED_ORG_ID });
    sts.validateCredential.mockResolvedValue({ valid: true });

    await handler.execute(new CreateCredentialCommand(SEED_ORG_ID, 'cred', 'access_key', 'AKID', 'secret'));
    await new Promise((r) => setTimeout(r, 10));
    expect(sts.validateCredential).toHaveBeenCalled();
  });

  it('should handle background validation error silently', async () => {
    credRepo.findByName.mockResolvedValue(null);
    credRepo.save.mockResolvedValue({ id: 'cred-new', organizationId: SEED_ORG_ID });
    sts.validateCredential.mockRejectedValue(new Error('STS fail'));

    const result = await handler.execute(new CreateCredentialCommand(SEED_ORG_ID, 'cred', 'access_key', 'AKID', 'secret'));
    expect(result).toEqual({ id: 'cred-new' });
  });
});

describe('UpdateCredentialHandler', () => {
  let handler: UpdateCredentialHandler;
  let credRepo: any;
  let encryption: any;

  beforeEach(() => {
    credRepo = { findById: jest.fn(), update: jest.fn() };
    encryption = { encrypt: jest.fn().mockReturnValue('enc') };
    handler = new UpdateCredentialHandler(credRepo, encryption);
  });

  it('should update specified fields', async () => {
    credRepo.findById.mockResolvedValue(mockCredential());
    credRepo.update.mockResolvedValue({});

    await handler.execute(new UpdateCredentialCommand('cred-001', SEED_ORG_ID, 'new-name', 'new-secret', 'arn:role', 'ext-id', 'eu-west-1'));
    expect(encryption.encrypt).toHaveBeenCalledWith('new-secret');
    expect(credRepo.update).toHaveBeenCalledWith('cred-001', SEED_ORG_ID, expect.objectContaining({
      name: 'new-name', region: 'eu-west-1', roleArn: 'arn:role', externalId: 'ext-id',
    }));
  });

  it('should throw NotFoundException when credential not found', async () => {
    credRepo.findById.mockResolvedValue(null);
    await expect(handler.execute(new UpdateCredentialCommand('cred-999', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should only update provided fields', async () => {
    credRepo.findById.mockResolvedValue(mockCredential());
    credRepo.update.mockResolvedValue({});

    await handler.execute(new UpdateCredentialCommand('cred-001', SEED_ORG_ID, undefined, undefined, undefined, undefined, undefined));
    expect(credRepo.update).toHaveBeenCalledWith('cred-001', SEED_ORG_ID, {});
  });
});

describe('DeleteCredentialHandler', () => {
  let handler: DeleteCredentialHandler;
  let credRepo: any;

  beforeEach(() => {
    credRepo = { softDelete: jest.fn() };
    handler = new DeleteCredentialHandler(credRepo);
  });

  it('should soft delete credential', async () => {
    await handler.execute(new DeleteCredentialCommand('cred-001', SEED_ORG_ID));
    expect(credRepo.softDelete).toHaveBeenCalledWith('cred-001', SEED_ORG_ID);
  });
});

describe('ValidateCredentialHandler', () => {
  let handler: ValidateCredentialHandler;
  let credRepo: any;
  let sts: any;

  beforeEach(() => {
    credRepo = { findById: jest.fn(), update: jest.fn() };
    sts = { validateCredential: jest.fn() };
    handler = new ValidateCredentialHandler(credRepo, sts);
  });

  it('should validate and return result', async () => {
    credRepo.findById.mockResolvedValue(mockCredential());
    sts.validateCredential.mockResolvedValue({ valid: true, accountId: '123456789012' });

    const result = await handler.execute(new ValidateCredentialCommand('cred-001', SEED_ORG_ID));
    expect(result).toEqual({ valid: true, accountId: '123456789012' });
    expect(credRepo.update).toHaveBeenCalledWith('cred-001', SEED_ORG_ID, expect.objectContaining({ isValid: true }));
  });

  it('should throw NotFoundException when credential not found', async () => {
    credRepo.findById.mockResolvedValue(null);
    await expect(handler.execute(new ValidateCredentialCommand('cred-999', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });
});

describe('RegisterInstanceHandler', () => {
  let handler: RegisterInstanceHandler;
  let instanceRepo: any;
  let credRepo: any;
  let rdsApi: any;

  beforeEach(() => {
    instanceRepo = { findByOrgAndIdentifier: jest.fn(), save: jest.fn() };
    credRepo = { findById: jest.fn() };
    rdsApi = { describeInstances: jest.fn() };
    handler = new RegisterInstanceHandler(instanceRepo, credRepo, rdsApi);
  });

  it('should register instance with metadata', async () => {
    credRepo.findById.mockResolvedValue(mockCredential());
    instanceRepo.findByOrgAndIdentifier.mockResolvedValue(null);
    rdsApi.describeInstances.mockResolvedValue([{
      DBInstanceIdentifier: 'my-db-instance', Engine: 'mysql', EngineVersion: '8.0.35',
      DBInstanceClass: 'db.t3.medium', StorageType: 'gp3', AllocatedStorage: 100,
      MaxAllocatedStorage: 1000, StorageEncrypted: true, MultiAZ: false,
      AvailabilityZone: 'us-east-1a',
      Endpoint: { Address: 'my-db.xxxx.us-east-1.rds.amazonaws.com', Port: 3306 },
      DBSubnetGroup: { VpcId: 'vpc-123', DBSubnetGroupName: 'subnet-group' },
      DBParameterGroups: [{ DBParameterGroupName: 'default.mysql8.0' }],
      DBInstanceStatus: 'available', PerformanceInsightsEnabled: true,
      EnhancedMonitoringResourceArn: 'arn:monitoring', MonitoringInterval: 60,
      ReadReplicaSourceDBInstanceIdentifier: null, ReadReplicaDBInstanceIdentifiers: [],
      BackupRetentionPeriod: 7, PreferredBackupWindow: '03:00-04:00',
      PreferredMaintenanceWindow: 'sun:04:00-sun:05:00', PendingModifiedValues: null,
    }]);
    instanceRepo.save.mockResolvedValue({ id: 'inst-new' });

    const result = await handler.execute(new RegisterInstanceCommand(SEED_ORG_ID, 'cred-001', 'my-db-instance', 'My DB', 'ws-001'));
    expect(result).toEqual({ id: 'inst-new' });
    const saved = instanceRepo.save.mock.calls[0][0];
    expect(saved.engine).toBe('mysql');
    expect(saved.storageEncrypted).toBe(true);
    expect(saved.endpointAddress).toBe('my-db.xxxx.us-east-1.rds.amazonaws.com');
  });

  it('should throw NotFoundException when credential not found', async () => {
    credRepo.findById.mockResolvedValue(null);
    await expect(handler.execute(new RegisterInstanceCommand(SEED_ORG_ID, 'cred-999', 'my-db'))).rejects.toThrow(NotFoundException);
  });

  it('should throw ConflictException when instance already registered', async () => {
    credRepo.findById.mockResolvedValue(mockCredential());
    instanceRepo.findByOrgAndIdentifier.mockResolvedValue(mockInstance());
    await expect(handler.execute(new RegisterInstanceCommand(SEED_ORG_ID, 'cred-001', 'my-db-instance'))).rejects.toThrow(ConflictException);
  });

  it('should handle RDS API error gracefully', async () => {
    credRepo.findById.mockResolvedValue(mockCredential());
    instanceRepo.findByOrgAndIdentifier.mockResolvedValue(null);
    rdsApi.describeInstances.mockRejectedValue(new Error('RDS fail'));
    instanceRepo.save.mockResolvedValue({ id: 'inst-new' });

    const result = await handler.execute(new RegisterInstanceCommand(SEED_ORG_ID, 'cred-001', 'my-db-instance'));
    expect(result).toEqual({ id: 'inst-new' });
    const saved = instanceRepo.save.mock.calls[0][0];
    expect(saved.engine).toBe('mysql');
  });

  it('should handle DBInstance not found in results', async () => {
    credRepo.findById.mockResolvedValue(mockCredential());
    instanceRepo.findByOrgAndIdentifier.mockResolvedValue(null);
    rdsApi.describeInstances.mockResolvedValue([]);
    instanceRepo.save.mockResolvedValue({ id: 'inst-new' });

    const result = await handler.execute(new RegisterInstanceCommand(SEED_ORG_ID, 'cred-001', 'my-db-instance'));
    const saved = instanceRepo.save.mock.calls[0][0];
    expect(saved.engine).toBeUndefined();
  });

  it('should use dbInstanceIdentifier as displayName fallback', async () => {
    credRepo.findById.mockResolvedValue(mockCredential());
    instanceRepo.findByOrgAndIdentifier.mockResolvedValue(null);
    rdsApi.describeInstances.mockRejectedValue(new Error('fail'));
    instanceRepo.save.mockResolvedValue({ id: 'inst-new' });

    await handler.execute(new RegisterInstanceCommand(SEED_ORG_ID, 'cred-001', 'my-db-instance'));
    const saved = instanceRepo.save.mock.calls[0][0];
    expect(saved.displayName).toBe('my-db-instance');
  });
});

describe('UpdateInstanceHandler', () => {
  let handler: UpdateInstanceHandler;
  let instanceRepo: any;

  beforeEach(() => {
    instanceRepo = { update: jest.fn() };
    handler = new UpdateInstanceHandler(instanceRepo);
  });

  it('should update only provided fields', async () => {
    await handler.execute(new UpdateInstanceCommand('inst-001', SEED_ORG_ID, 'New Name', true, 'conn-001'));
    expect(instanceRepo.update).toHaveBeenCalledWith('inst-001', SEED_ORG_ID, {
      displayName: 'New Name', collectionEnabled: true, agentConnectionId: 'conn-001',
    });
  });

  it('should handle undefined fields', async () => {
    await handler.execute(new UpdateInstanceCommand('inst-001', SEED_ORG_ID));
    expect(instanceRepo.update).toHaveBeenCalledWith('inst-001', SEED_ORG_ID, {});
  });
});

describe('DeleteInstanceHandler', () => {
  let handler: DeleteInstanceHandler;
  let instanceRepo: any;

  beforeEach(() => {
    instanceRepo = { softDelete: jest.fn() };
    handler = new DeleteInstanceHandler(instanceRepo);
  });

  it('should soft delete instance', async () => {
    await handler.execute(new DeleteInstanceCommand('inst-001', SEED_ORG_ID));
    expect(instanceRepo.softDelete).toHaveBeenCalledWith('inst-001', SEED_ORG_ID);
  });
});

describe('RefreshInstanceMetadataHandler', () => {
  let handler: RefreshInstanceMetadataHandler;
  let instanceRepo: any;
  let credRepo: any;
  let rdsApi: any;

  beforeEach(() => {
    instanceRepo = { findById: jest.fn(), update: jest.fn() };
    credRepo = { findById: jest.fn() };
    rdsApi = { describeInstances: jest.fn() };
    handler = new RefreshInstanceMetadataHandler(instanceRepo, credRepo, rdsApi);
  });

  it('should refresh metadata for instance', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    credRepo.findById.mockResolvedValue(mockCredential());
    rdsApi.describeInstances.mockResolvedValue([{
      DBInstanceIdentifier: 'my-db-instance', EngineVersion: '8.0.36',
      DBInstanceClass: 'db.t3.large', DBInstanceStatus: 'available', MultiAZ: true,
      Endpoint: { Address: 'new-endpoint', Port: 3306 }, AllocatedStorage: 200,
      ReadReplicaDBInstanceIdentifiers: ['replica-1'], PendingModifiedValues: null,
    }]);
    instanceRepo.update.mockResolvedValue(undefined);

    await handler.execute(new RefreshInstanceMetadataCommand('inst-001', SEED_ORG_ID));
    expect(instanceRepo.update).toHaveBeenCalledWith('inst-001', SEED_ORG_ID, expect.objectContaining({
      engineVersion: '8.0.36', multiAz: true, allocatedStorage: 200,
    }));
  });

  it('should return early when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    await handler.execute(new RefreshInstanceMetadataCommand('inst-999', SEED_ORG_ID));
    expect(credRepo.findById).not.toHaveBeenCalled();
  });

  it('should return early when credential not found', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    credRepo.findById.mockResolvedValue(null);
    await handler.execute(new RefreshInstanceMetadataCommand('inst-001', SEED_ORG_ID));
    expect(rdsApi.describeInstances).not.toHaveBeenCalled();
  });

  it('should handle RDS API error gracefully', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    credRepo.findById.mockResolvedValue(mockCredential());
    rdsApi.describeInstances.mockRejectedValue(new Error('RDS fail'));

    await handler.execute(new RefreshInstanceMetadataCommand('inst-001', SEED_ORG_ID));
    expect(instanceRepo.update).not.toHaveBeenCalled();
  });

  it('should handle DBInstance not found in results', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    credRepo.findById.mockResolvedValue(mockCredential());
    rdsApi.describeInstances.mockResolvedValue([]);

    await handler.execute(new RefreshInstanceMetadataCommand('inst-001', SEED_ORG_ID));
    expect(instanceRepo.update).not.toHaveBeenCalled();
  });
});

describe('IngestCloudwatchMetricsHandler', () => {
  let handler: IngestCloudwatchMetricsHandler;
  let instanceRepo: any;
  let credRepo: any;
  let cw: any;
  let ch: any;

  beforeEach(() => {
    instanceRepo = { findById: jest.fn() };
    credRepo = { findById: jest.fn() };
    cw = { fetchMetrics: jest.fn() };
    ch = { insertMetrics: jest.fn() };
    handler = new IngestCloudwatchMetricsHandler(instanceRepo, credRepo, cw, ch);
  });

  it('should ingest cloudwatch metrics', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    credRepo.findById.mockResolvedValue(mockCredential());
    cw.fetchMetrics.mockResolvedValue([
      { metricName: 'CPUUtilization', value: 50, timestamp: new Date('2026-01-01') },
    ]);
    ch.insertMetrics.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestCloudwatchMetricsCommand('inst-001', SEED_ORG_ID, new Date(), new Date()));
    expect(result).toEqual({ ingested: 1 });
  });

  it('should return zero when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new IngestCloudwatchMetricsCommand('inst-999', SEED_ORG_ID, new Date(), new Date()));
    expect(result).toEqual({ ingested: 0 });
  });

  it('should return zero when credential not found', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    credRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new IngestCloudwatchMetricsCommand('inst-001', SEED_ORG_ID, new Date(), new Date()));
    expect(result).toEqual({ ingested: 0 });
  });

  it('should handle string timestamp in metrics', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    credRepo.findById.mockResolvedValue(mockCredential());
    cw.fetchMetrics.mockResolvedValue([
      { metricName: 'cpu', value: 10, timestamp: '2026-01-01T00:00:00Z' },
    ]);
    ch.insertMetrics.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestCloudwatchMetricsCommand('inst-001', SEED_ORG_ID, new Date(), new Date()));
    expect(result).toEqual({ ingested: 1 });
  });
});

describe('IngestEnhancedMonitoringHandler', () => {
  let handler: IngestEnhancedMonitoringHandler;
  let instanceRepo: any;
  let credRepo: any;
  let em: any;
  let ch: any;

  beforeEach(() => {
    instanceRepo = { findById: jest.fn() };
    credRepo = { findById: jest.fn() };
    em = { fetchMetrics: jest.fn() };
    ch = { insertMetrics: jest.fn() };
    handler = new IngestEnhancedMonitoringHandler(instanceRepo, credRepo, em, ch);
  });

  it('should return zero when enhanced monitoring disabled', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance({ enhancedMonitoringEnabled: false }));
    const result = await handler.execute(new IngestEnhancedMonitoringCommand('inst-001', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 0 });
  });

  it('should ingest enhanced monitoring metrics', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance({ enhancedMonitoringEnabled: true }));
    credRepo.findById.mockResolvedValue(mockCredential());
    em.fetchMetrics.mockResolvedValue([
      { metricName: 'cpu_user', value: 20, timestamp: new Date(), dimensions: { cpu: '0' } },
    ]);
    ch.insertMetrics.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestEnhancedMonitoringCommand('inst-001', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 1 });
    expect(ch.insertMetrics).toHaveBeenCalledWith([expect.objectContaining({ source: 'enhanced_monitoring' })]);
  });

  it('should return zero when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new IngestEnhancedMonitoringCommand('inst-999', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 0 });
  });

  it('should return zero when credential not found', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance({ enhancedMonitoringEnabled: true }));
    credRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new IngestEnhancedMonitoringCommand('inst-001', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 0 });
  });

  it('should handle metrics without dimensions', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance({ enhancedMonitoringEnabled: true }));
    credRepo.findById.mockResolvedValue(mockCredential());
    em.fetchMetrics.mockResolvedValue([
      { metricName: 'mem_free', value: 500, timestamp: new Date() },
    ]);
    ch.insertMetrics.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestEnhancedMonitoringCommand('inst-001', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 1 });
  });
});

describe('IngestPerformanceInsightsHandler (RDS MySQL)', () => {
  let handler: IngestPerformanceInsightsHandler;
  let instanceRepo: any;
  let credRepo: any;
  let pi: any;
  let ch: any;

  beforeEach(() => {
    instanceRepo = { findById: jest.fn() };
    credRepo = { findById: jest.fn() };
    pi = { getResourceMetrics: jest.fn() };
    ch = { insertPiMetrics: jest.fn() };
    handler = new IngestPerformanceInsightsHandler(instanceRepo, credRepo, pi, ch);
  });

  it('should return zero when PI disabled', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance({ performanceInsightsEnabled: false }));
    const result = await handler.execute(new IngestPerformanceInsightsCommand('inst-001', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 0 });
  });

  it('should ingest PI metrics', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance({ performanceInsightsEnabled: true }));
    credRepo.findById.mockResolvedValue(mockCredential());
    pi.getResourceMetrics.mockResolvedValue([
      { metric: 'db.load.avg', dimensionGroup: 'db', dimensionValue: 'my-db', value: 5, timestamp: new Date() },
    ]);
    ch.insertPiMetrics.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestPerformanceInsightsCommand('inst-001', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 1 });
  });

  it('should return zero when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new IngestPerformanceInsightsCommand('inst-999', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 0 });
  });

  it('should return zero when credential not found', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance({ performanceInsightsEnabled: true }));
    credRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new IngestPerformanceInsightsCommand('inst-001', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 0 });
  });
});

describe('IngestRdsEventsHandler', () => {
  let handler: IngestRdsEventsHandler;
  let instanceRepo: any;
  let credRepo: any;
  let rdsApi: any;
  let ch: any;

  beforeEach(() => {
    instanceRepo = { findById: jest.fn() };
    credRepo = { findById: jest.fn() };
    rdsApi = { describeEvents: jest.fn() };
    ch = { insertEvents: jest.fn() };
    handler = new IngestRdsEventsHandler(instanceRepo, credRepo, rdsApi, ch);
  });

  it('should ingest RDS events', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    credRepo.findById.mockResolvedValue(mockCredential());
    rdsApi.describeEvents.mockResolvedValue([
      { SourceType: 'db-instance', EventCategories: ['backup'], Message: 'Backup completed', Date: new Date() },
    ]);
    ch.insertEvents.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestRdsEventsCommand('inst-001', SEED_ORG_ID, new Date(), new Date()));
    expect(result).toEqual({ ingested: 1 });
  });

  it('should handle events with missing fields', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    credRepo.findById.mockResolvedValue(mockCredential());
    rdsApi.describeEvents.mockResolvedValue([{}]);
    ch.insertEvents.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestRdsEventsCommand('inst-001', SEED_ORG_ID, new Date(), new Date()));
    expect(result).toEqual({ ingested: 1 });
    const row = ch.insertEvents.mock.calls[0][0][0];
    expect(row.source_type).toBe('db-instance');
    expect(row.event_category).toBe('general');
    expect(row.message).toBe('');
  });

  it('should return zero when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new IngestRdsEventsCommand('inst-999', SEED_ORG_ID, new Date(), new Date()));
    expect(result).toEqual({ ingested: 0 });
  });
});

describe('IngestSlowQueryLogHandler', () => {
  let handler: IngestSlowQueryLogHandler;
  let instanceRepo: any;
  let credRepo: any;
  let rdsApi: any;
  let ch: any;

  beforeEach(() => {
    instanceRepo = { findById: jest.fn() };
    credRepo = { findById: jest.fn() };
    rdsApi = { downloadLogFilePortion: jest.fn(), parseSlowQueryLog: jest.fn() };
    ch = { insertQueries: jest.fn() };
    handler = new IngestSlowQueryLogHandler(instanceRepo, credRepo, rdsApi, ch);
  });

  it('should ingest slow query log entries', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    credRepo.findById.mockResolvedValue(mockCredential());
    rdsApi.downloadLogFilePortion.mockResolvedValue({ LogFileData: '# Time: ...\nSELECT * FROM users' });
    rdsApi.parseSlowQueryLog.mockReturnValue([
      { queryText: 'SELECT * FROM users', queryTime: 5, lockTime: 0.1, rowsExamined: 1000, rowsSent: 50, user: 'admin', timestamp: new Date() },
    ]);
    ch.insertQueries.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestSlowQueryLogCommand('inst-001', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 1 });
    const row = ch.insertQueries.mock.calls[0][0][0];
    expect(row.query_digest).toBe('SELECT * FROM users'.substring(0, 64));
    expect(row.total_latency_ms).toBe(5000);
  });

  it('should return zero when no LogFileData', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    credRepo.findById.mockResolvedValue(mockCredential());
    rdsApi.downloadLogFilePortion.mockResolvedValue({ LogFileData: null });

    const result = await handler.execute(new IngestSlowQueryLogCommand('inst-001', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 0 });
  });

  it('should return zero when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new IngestSlowQueryLogCommand('inst-999', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 0 });
  });

  it('should handle download error gracefully', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    credRepo.findById.mockResolvedValue(mockCredential());
    rdsApi.downloadLogFilePortion.mockRejectedValue(new Error('Download fail'));

    const result = await handler.execute(new IngestSlowQueryLogCommand('inst-001', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 0 });
  });

  it('should handle entries with missing fields', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    credRepo.findById.mockResolvedValue(mockCredential());
    rdsApi.downloadLogFilePortion.mockResolvedValue({ LogFileData: 'log data' });
    rdsApi.parseSlowQueryLog.mockReturnValue([
      { queryTime: 2, lockTime: 0, rowsExamined: 0, rowsSent: 0 },
    ]);
    ch.insertQueries.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestSlowQueryLogCommand('inst-001', SEED_ORG_ID));
    expect(result).toEqual({ ingested: 1 });
    const row = ch.insertQueries.mock.calls[0][0][0];
    expect(row.query_digest).toBe('');
    expect(row.query_text).toBe('');
  });
});

describe('IngestAgentMetricsHandler', () => {
  let handler: IngestAgentMetricsHandler;
  let ch: any;

  beforeEach(() => {
    ch = { insertMetrics: jest.fn(), insertQueries: jest.fn() };
    const instanceRepo = { findById: jest.fn().mockResolvedValue({ id: 'inst-001' }) };
    handler = new IngestAgentMetricsHandler(ch, instanceRepo as any);
  });

  it('should ingest both globalStatus and queryDigests', async () => {
    const payload = {
      dbInstanceIdentifier: 'my-db',
      globalStatus: { Threads_connected: 10, Threads_running: 2 },
      queryDigests: [
        { digest: 'abc', queryText: 'SELECT 1', schema: 'test', user: 'admin', execCount: 100, totalLatencyMs: 5000, avgLatencyMs: 50, maxLatencyMs: 200, rowsExamined: 1000, rowsSent: 100, lockTimeMs: 10, fullScans: 5, tmpTables: 2, tmpDiskTables: 1, sortMergePasses: 0, noIndexUsed: 3 },
      ],
    };

    const result = await handler.execute(new IngestAgentMetricsCommand('inst-001', SEED_ORG_ID, payload));
    expect(result).toEqual({ ingested: 3 });
    expect(ch.insertMetrics).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ metric_name: 'Threads_connected', value: 10 }),
    ]));
    expect(ch.insertQueries).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ query_digest: 'abc', source: 'agent_perf_schema' }),
    ]));
  });

  it('should handle only globalStatus', async () => {
    const payload = { globalStatus: { uptime: 3600 } };
    const result = await handler.execute(new IngestAgentMetricsCommand('inst-001', SEED_ORG_ID, payload));
    expect(result).toEqual({ ingested: 1 });
    expect(ch.insertMetrics).toHaveBeenCalled();
    expect(ch.insertQueries).not.toHaveBeenCalled();
  });

  it('should handle only queryDigests', async () => {
    const payload = { queryDigests: [{ digest: 'd1', queryText: 'SELECT 1' }] };
    const result = await handler.execute(new IngestAgentMetricsCommand('inst-001', SEED_ORG_ID, payload));
    expect(result).toEqual({ ingested: 1 });
    expect(ch.insertMetrics).not.toHaveBeenCalled();
    expect(ch.insertQueries).toHaveBeenCalled();
  });

  it('should handle empty payload', async () => {
    const payload = {};
    const result = await handler.execute(new IngestAgentMetricsCommand('inst-001', SEED_ORG_ID, payload));
    expect(result).toEqual({ ingested: 0 });
  });

  it('should handle missing optional fields in queryDigests', async () => {
    const payload = { queryDigests: [{}] };
    const result = await handler.execute(new IngestAgentMetricsCommand('inst-001', SEED_ORG_ID, payload));
    expect(result).toEqual({ ingested: 1 });
    const row = ch.insertQueries.mock.calls[0][0][0];
    expect(row.query_digest).toBe('');
    expect(row.exec_count).toBe(0);
  });
});

describe('GetCredentialsHandler', () => {
  let handler: GetCredentialsHandler;
  let credRepo: any;

  beforeEach(() => {
    credRepo = { findAll: jest.fn() };
    handler = new GetCredentialsHandler(credRepo);
  });

  it('should return credentials without secret keys', async () => {
    credRepo.findAll.mockResolvedValue({
      items: [mockCredential(), mockCredential({ id: 'cred-002', encryptedSecretKey: 'secret2' })],
      total: 2,
    });

    const result = await handler.execute(new GetCredentialsQuery(SEED_ORG_ID, 1, 10));
    expect(result.total).toBe(2);
    expect(result.items).toHaveLength(2);
    expect(result.items[0].encryptedSecretKey).toBeUndefined();
    expect(result.items[1].encryptedSecretKey).toBeUndefined();
  });
});

describe('GetCredentialByIdHandler', () => {
  let handler: GetCredentialByIdHandler;
  let credRepo: any;

  beforeEach(() => {
    credRepo = { findById: jest.fn() };
    handler = new GetCredentialByIdHandler(credRepo);
  });

  it('should return credential without secret key', async () => {
    credRepo.findById.mockResolvedValue(mockCredential());
    const result = await handler.execute(new GetCredentialByIdQuery('cred-001', SEED_ORG_ID));
    expect(result.encryptedSecretKey).toBeUndefined();
    expect(result.id).toBe('cred-001');
  });

  it('should throw NotFoundException when not found', async () => {
    credRepo.findById.mockResolvedValue(null);
    await expect(handler.execute(new GetCredentialByIdQuery('cred-999', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });
});

describe('GetInstancesHandler', () => {
  let handler: GetInstancesHandler;
  let instanceRepo: any;

  beforeEach(() => {
    instanceRepo = { findAll: jest.fn() };
    handler = new GetInstancesHandler(instanceRepo);
  });

  it('should pass filters to repo', async () => {
    instanceRepo.findAll.mockResolvedValue([]);
    await handler.execute(new GetInstancesQuery(SEED_ORG_ID, 'available', 'mysql', 1, 20));
    expect(instanceRepo.findAll).toHaveBeenCalledWith(SEED_ORG_ID, { status: 'available', engine: 'mysql' }, 1, 20);
  });
});

describe('GetInstanceByIdHandler', () => {
  let handler: GetInstanceByIdHandler;
  let instanceRepo: any;

  beforeEach(() => {
    instanceRepo = { findById: jest.fn() };
    handler = new GetInstanceByIdHandler(instanceRepo);
  });

  it('should return instance', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    const result = await handler.execute(new GetInstanceByIdQuery('inst-001', SEED_ORG_ID));
    expect(result.id).toBe('inst-001');
  });

  it('should throw NotFoundException when not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    await expect(handler.execute(new GetInstanceByIdQuery('inst-999', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });
});

describe('DiscoverInstancesHandler', () => {
  let handler: DiscoverInstancesHandler;
  let credRepo: any;
  let instanceRepo: any;
  let rdsApi: any;

  beforeEach(() => {
    credRepo = { findById: jest.fn() };
    instanceRepo = { findAll: jest.fn() };
    rdsApi = { describeInstances: jest.fn() };
    handler = new DiscoverInstancesHandler(credRepo, instanceRepo, rdsApi);
  });

  it('should discover unregistered instances', async () => {
    credRepo.findById.mockResolvedValue(mockCredential());
    rdsApi.describeInstances.mockResolvedValue([
      { DBInstanceIdentifier: 'db-1', Engine: 'mysql', EngineVersion: '8.0', DBInstanceClass: 'db.t3.medium', DBInstanceStatus: 'available', Endpoint: { Address: 'db-1.xxx' }, MultiAZ: false, StorageEncrypted: false, AllocatedStorage: 50 },
      { DBInstanceIdentifier: 'db-2', Engine: 'mariadb', EngineVersion: '10.6', DBInstanceClass: 'db.t3.small', DBInstanceStatus: 'available', Endpoint: null, MultiAZ: true, StorageEncrypted: true, AllocatedStorage: 100 },
    ]);
    instanceRepo.findAll.mockResolvedValue({ items: [{ dbInstanceIdentifier: 'db-1' }], total: 1 });

    const result = await handler.execute(new DiscoverInstancesQuery(SEED_ORG_ID, 'cred-001'));
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0].dbInstanceIdentifier).toBe('db-2');
    expect(result.total).toBe(1);
  });

  it('should throw NotFoundException when credential not found', async () => {
    credRepo.findById.mockResolvedValue(null);
    await expect(handler.execute(new DiscoverInstancesQuery(SEED_ORG_ID, 'cred-999'))).rejects.toThrow(NotFoundException);
  });

  it('should use default engineFilter', async () => {
    credRepo.findById.mockResolvedValue(mockCredential());
    rdsApi.describeInstances.mockResolvedValue([]);
    instanceRepo.findAll.mockResolvedValue({ items: [], total: 0 });

    await handler.execute(new DiscoverInstancesQuery(SEED_ORG_ID, 'cred-001'));
    expect(rdsApi.describeInstances).toHaveBeenCalledWith(expect.anything(), 'mysql,mariadb');
  });

  it('should use provided engineFilter', async () => {
    credRepo.findById.mockResolvedValue(mockCredential());
    rdsApi.describeInstances.mockResolvedValue([]);
    instanceRepo.findAll.mockResolvedValue({ items: [], total: 0 });

    await handler.execute(new DiscoverInstancesQuery(SEED_ORG_ID, 'cred-001', 'mysql'));
    expect(rdsApi.describeInstances).toHaveBeenCalledWith(expect.anything(), 'mysql');
  });
});

describe('GetReplicasHandler', () => {
  let handler: GetReplicasHandler;
  let instanceRepo: any;

  beforeEach(() => {
    instanceRepo = { findById: jest.fn(), findReplicas: jest.fn() };
    handler = new GetReplicasHandler(instanceRepo);
  });

  it('should return replicas', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    instanceRepo.findReplicas.mockResolvedValue([{ id: 'rep-1' }]);

    const result = await handler.execute(new GetReplicasQuery('inst-001', SEED_ORG_ID));
    expect(result).toEqual({ replicas: [{ id: 'rep-1' }] });
  });

  it('should throw NotFoundException when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    await expect(handler.execute(new GetReplicasQuery('inst-999', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });
});

describe('GetMetricsHandler', () => {
  let handler: GetMetricsHandler;
  let ch: any;

  beforeEach(() => {
    ch = { queryMetrics: jest.fn() };
    handler = new GetMetricsHandler(ch);
  });

  it('should query metrics from ClickHouse', async () => {
    ch.queryMetrics.mockResolvedValue([]);
    await handler.execute(new GetMetricsQuery(SEED_ORG_ID, 'inst-001', ['cpu'], new Date(), new Date(), '1m'));
    expect(ch.queryMetrics).toHaveBeenCalled();
  });
});

describe('GetQueriesHandler', () => {
  let handler: GetQueriesHandler;
  let ch: any;

  beforeEach(() => {
    ch = { queryTopQueries: jest.fn() };
    handler = new GetQueriesHandler(ch);
  });

  it('should query top queries', async () => {
    ch.queryTopQueries.mockResolvedValue([]);
    await handler.execute(new GetQueriesQuery(SEED_ORG_ID, 'inst-001', new Date(), new Date()));
    expect(ch.queryTopQueries).toHaveBeenCalled();
  });
});

describe('GetSlowQueriesHandler', () => {
  let handler: GetSlowQueriesHandler;
  let ch: any;

  beforeEach(() => {
    ch = { queryTopQueries: jest.fn() };
    handler = new GetSlowQueriesHandler(ch);
  });

  it('should query slow queries via queryTopQueries', async () => {
    ch.queryTopQueries.mockResolvedValue([]);
    await handler.execute(new GetSlowQueriesQuery(SEED_ORG_ID, 'inst-001', new Date(), new Date()));
    expect(ch.queryTopQueries).toHaveBeenCalled();
  });
});

describe('GetEventsHandler', () => {
  let handler: GetEventsHandler;
  let ch: any;

  beforeEach(() => {
    ch = { queryEvents: jest.fn() };
    handler = new GetEventsHandler(ch);
  });

  it('should query events', async () => {
    ch.queryEvents.mockResolvedValue([]);
    await handler.execute(new GetEventsQuery(SEED_ORG_ID, 'inst-001', new Date(), new Date()));
    expect(ch.queryEvents).toHaveBeenCalled();
  });
});

describe('GetPerformanceInsightsHandler', () => {
  let handler: GetPerformanceInsightsHandler;
  let ch: any;

  beforeEach(() => {
    ch = { queryPiMetrics: jest.fn() };
    handler = new GetPerformanceInsightsHandler(ch);
  });

  it('should query PI metrics', async () => {
    ch.queryPiMetrics.mockResolvedValue([]);
    await handler.execute(new GetPerformanceInsightsQuery(SEED_ORG_ID, 'inst-001', new Date(), new Date()));
    expect(ch.queryPiMetrics).toHaveBeenCalled();
  });
});

describe('GetOverviewHandler', () => {
  let handler: GetOverviewHandler;
  let instanceRepo: any;

  beforeEach(() => {
    instanceRepo = { findAll: jest.fn() };
    handler = new GetOverviewHandler(instanceRepo);
  });

  it('should return overview stats', async () => {
    instanceRepo.findAll.mockResolvedValue({
      items: [
        mockInstance({ engine: 'mysql', dbStatus: 'available', isReadReplica: false, allocatedStorage: 100 }),
        mockInstance({ id: 'inst-002', engine: 'mysql', dbStatus: 'modifying', isReadReplica: false, allocatedStorage: 200 }),
        mockInstance({ id: 'inst-003', engine: 'mariadb', dbStatus: 'failed', isReadReplica: true, allocatedStorage: 50 }),
      ],
      total: 3,
    });

    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID));
    expect(result.totalInstances).toBe(3);
    expect(result.healthyInstances).toBe(1);
    expect(result.warningInstances).toBe(1);
    expect(result.criticalInstances).toBe(1);
    expect(result.mysqlInstances).toBe(2);
    expect(result.mariadbInstances).toBe(1);
    expect(result.replicaInstances).toBe(1);
    expect(result.totalStorage).toBe(350);
  });

  it('should handle empty instances', async () => {
    instanceRepo.findAll.mockResolvedValue({ items: [], total: 0 });
    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID));
    expect(result.totalInstances).toBe(0);
    expect(result.totalStorage).toBe(0);
  });

  it('should count upgrading as warning', async () => {
    instanceRepo.findAll.mockResolvedValue({
      items: [mockInstance({ dbStatus: 'upgrading' })],
      total: 1,
    });
    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID));
    expect(result.warningInstances).toBe(1);
  });

  it('should count incompatible-restore as critical', async () => {
    instanceRepo.findAll.mockResolvedValue({
      items: [mockInstance({ dbStatus: 'incompatible-restore' })],
      total: 1,
    });
    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID));
    expect(result.criticalInstances).toBe(1);
  });

  it('should handle null allocatedStorage', async () => {
    instanceRepo.findAll.mockResolvedValue({
      items: [mockInstance({ allocatedStorage: null })],
      total: 1,
    });
    const result = await handler.execute(new GetOverviewQuery(SEED_ORG_ID));
    expect(result.totalStorage).toBe(0);
  });
});
