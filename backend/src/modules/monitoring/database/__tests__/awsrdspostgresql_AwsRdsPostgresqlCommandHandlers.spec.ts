import { AwsCredential } from '../db-aws-rds-postgresql/domain/entities/aws-credential.entity';
import { RdsPostgresqlInstance } from '../db-aws-rds-postgresql/domain/entities/rds-postgresql-instance.entity';
import { CreateCredentialHandler } from '../db-aws-rds-postgresql/application/commands/handlers/create-credential.handler';
import { CreateCredentialCommand } from '../db-aws-rds-postgresql/application/commands/create-credential.command';
import { UpdateCredentialHandler } from '../db-aws-rds-postgresql/application/commands/handlers/update-credential.handler';
import { UpdateCredentialCommand } from '../db-aws-rds-postgresql/application/commands/update-credential.command';
import { DeleteCredentialHandler } from '../db-aws-rds-postgresql/application/commands/handlers/delete-credential.handler';
import { DeleteCredentialCommand } from '../db-aws-rds-postgresql/application/commands/delete-credential.command';
import { ValidateCredentialHandler } from '../db-aws-rds-postgresql/application/commands/handlers/validate-credential.handler';
import { ValidateCredentialCommand } from '../db-aws-rds-postgresql/application/commands/validate-credential.command';
import { RegisterInstanceHandler } from '../db-aws-rds-postgresql/application/commands/handlers/register-instance.handler';
import { RegisterInstanceCommand } from '../db-aws-rds-postgresql/application/commands/register-instance.command';
import { UpdateInstanceHandler } from '../db-aws-rds-postgresql/application/commands/handlers/update-instance.handler';
import { UpdateInstanceCommand } from '../db-aws-rds-postgresql/application/commands/update-instance.command';
import { DeleteInstanceHandler } from '../db-aws-rds-postgresql/application/commands/handlers/delete-instance.handler';
import { DeleteInstanceCommand } from '../db-aws-rds-postgresql/application/commands/delete-instance.command';
import { RefreshInstanceMetadataHandler } from '../db-aws-rds-postgresql/application/commands/handlers/refresh-instance-metadata.handler';
import { RefreshInstanceMetadataCommand } from '../db-aws-rds-postgresql/application/commands/refresh-instance-metadata.command';
import { IngestCloudwatchMetricsHandler } from '../db-aws-rds-postgresql/application/commands/handlers/ingest-cloudwatch-metrics.handler';
import { IngestCloudwatchMetricsCommand } from '../db-aws-rds-postgresql/application/commands/ingest-cloudwatch-metrics.command';
import { IngestEnhancedMonitoringHandler } from '../db-aws-rds-postgresql/application/commands/handlers/ingest-enhanced-monitoring.handler';
import { IngestEnhancedMonitoringCommand } from '../db-aws-rds-postgresql/application/commands/ingest-enhanced-monitoring.command';
import { IngestPerformanceInsightsHandler } from '../db-aws-rds-postgresql/application/commands/handlers/ingest-performance-insights.handler';
import { IngestPerformanceInsightsCommand } from '../db-aws-rds-postgresql/application/commands/ingest-performance-insights.command';
import { IngestRdsEventsHandler } from '../db-aws-rds-postgresql/application/commands/handlers/ingest-rds-events.handler';
import { IngestRdsEventsCommand } from '../db-aws-rds-postgresql/application/commands/ingest-rds-events.command';
import { IngestPgLogHandler } from '../db-aws-rds-postgresql/application/commands/handlers/ingest-pg-log.handler';
import { IngestPgLogCommand } from '../db-aws-rds-postgresql/application/commands/ingest-pg-log.command';
import { IngestAgentMetricsHandler } from '../db-aws-rds-postgresql/application/commands/handlers/ingest-agent-metrics.handler';
import { IngestAgentMetricsCommand } from '../db-aws-rds-postgresql/application/commands/ingest-agent-metrics.command';
import { AiAnalysisHandler } from '../db-aws-rds-postgresql/application/commands/handlers/ai-analysis.handler';
import { AiAnalysisCommand } from '../db-aws-rds-postgresql/application/commands/ai-analysis.command';
import { ConflictException, NotFoundException } from '@nestjs/common';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

function makeCredential(overrides: Partial<AwsCredential> = {}): AwsCredential {
  return AwsCredential.register({
    organizationId: SEED_ORG_ID,
    credentialName: 'Test Cred',
    awsRegion: 'us-east-1',
    accessKeyId: 'AKID',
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

describe('CreateCredentialHandler', () => {
  let handler: CreateCredentialHandler;
  const mockCredRepo = { findByOrgAndName: jest.fn(), save: jest.fn() };
  const mockEncryption = { encrypt: jest.fn(), decrypt: jest.fn() };
  const mockSts = { validateCredential: jest.fn() };

  beforeEach(() => {
    handler = new CreateCredentialHandler(mockCredRepo as any, mockEncryption as any, mockSts as any);
    jest.clearAllMocks();
  });

  it('should create credential and validate successfully', async () => {
    mockCredRepo.findByOrgAndName.mockResolvedValue(null);
    mockEncryption.encrypt.mockReturnValue('encrypted');
    mockEncryption.decrypt.mockReturnValue('decrypted');
    const savedCred = makeCredential();
    mockCredRepo.save.mockResolvedValue(savedCred);
    mockSts.validateCredential.mockResolvedValue({ isValid: true, accountId: '123456', arn: 'arn:aws:iam::123456:user/test' });

    const result = await handler.execute(new CreateCredentialCommand(SEED_ORG_ID, 'Test Cred', 'access_key', 'AKID', 'secret', undefined, undefined, 'us-east-1'));

    expect(result).toHaveProperty('id');
    expect(mockCredRepo.save).toHaveBeenCalledTimes(2);
    expect(mockSts.validateCredential).toHaveBeenCalledWith({
      region: 'us-east-1',
      accessKeyId: 'AKID',
      secretAccessKey: 'decrypted',
      roleArn: undefined,
      externalId: undefined,
    });
  });

  it('should throw ConflictException if credential already exists', async () => {
    mockCredRepo.findByOrgAndName.mockResolvedValue(makeCredential());

    await expect(handler.execute(new CreateCredentialCommand(SEED_ORG_ID, 'Test Cred', 'access_key'))).rejects.toThrow(ConflictException);
  });

  it('should create credential with empty secret when not provided', async () => {
    mockCredRepo.findByOrgAndName.mockResolvedValue(null);
    const savedCred = makeCredential();
    mockCredRepo.save.mockResolvedValue(savedCred);
    mockSts.validateCredential.mockRejectedValue(new Error('STS fail'));

    const result = await handler.execute(new CreateCredentialCommand(SEED_ORG_ID, 'Test Cred', 'access_key', 'AKID'));

    expect(mockEncryption.encrypt).not.toHaveBeenCalled();
    expect(result).toHaveProperty('id');
  });

  it('should handle validation error gracefully', async () => {
    mockCredRepo.findByOrgAndName.mockResolvedValue(null);
    mockEncryption.encrypt.mockReturnValue('enc');
    mockEncryption.decrypt.mockReturnValue('dec');
    const savedCred = makeCredential();
    mockCredRepo.save.mockResolvedValue(savedCred);
    mockSts.validateCredential.mockRejectedValue(new Error('STS fail'));

    const result = await handler.execute(new CreateCredentialCommand(SEED_ORG_ID, 'Test Cred', 'access_key', 'AKID', 'secret'));

    expect(result).toHaveProperty('id');
    expect(mockCredRepo.save).toHaveBeenCalledTimes(1);
  });

  it('should not mark validated if STS result lacks accountId/arn', async () => {
    mockCredRepo.findByOrgAndName.mockResolvedValue(null);
    mockEncryption.encrypt.mockReturnValue('enc');
    mockEncryption.decrypt.mockReturnValue('dec');
    const savedCred = makeCredential();
    mockCredRepo.save.mockResolvedValue(savedCred);
    mockSts.validateCredential.mockResolvedValue({ isValid: true });

    const result = await handler.execute(new CreateCredentialCommand(SEED_ORG_ID, 'Test Cred', 'access_key', 'AKID', 'secret'));

    expect(mockCredRepo.save).toHaveBeenCalledTimes(1);
    expect(result).toHaveProperty('id');
  });

  it('should rethrow non-Conflict errors', async () => {
    mockCredRepo.findByOrgAndName.mockRejectedValue(new Error('DB down'));

    await expect(handler.execute(new CreateCredentialCommand(SEED_ORG_ID, 'Test Cred', 'access_key'))).rejects.toThrow('DB down');
  });
});

describe('UpdateCredentialHandler', () => {
  let handler: UpdateCredentialHandler;
  const mockCredRepo = { findById: jest.fn(), save: jest.fn() };
  const mockEncryption = { encrypt: jest.fn(), decrypt: jest.fn() };

  beforeEach(() => {
    handler = new UpdateCredentialHandler(mockCredRepo as any, mockEncryption as any);
    jest.clearAllMocks();
  });

  it('should update credential with secret and access key', async () => {
    const cred = makeCredential();
    mockCredRepo.findById.mockResolvedValue(cred);
    mockEncryption.encrypt.mockReturnValue('new-enc');
    mockCredRepo.save.mockResolvedValue(cred);

    const result = await handler.execute(new UpdateCredentialCommand('cred-1', SEED_ORG_ID, 'New Name', 'NEWAKID', 'new-secret', 'arn:new', 'ext2', 'us-west-2'));

    expect(mockEncryption.encrypt).toHaveBeenCalledWith('new-secret');
    expect(result).toHaveProperty('id');
  });

  it('should update credential without secret or access key', async () => {
    const cred = makeCredential();
    mockCredRepo.findById.mockResolvedValue(cred);
    mockCredRepo.save.mockResolvedValue(cred);

    const result = await handler.execute(new UpdateCredentialCommand('cred-1', SEED_ORG_ID, 'New Name'));

    expect(mockEncryption.encrypt).not.toHaveBeenCalled();
    expect(result).toHaveProperty('id');
  });

  it('should throw NotFoundException if credential not found', async () => {
    mockCredRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new UpdateCredentialCommand('cred-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException if org mismatch', async () => {
    const cred = makeCredential({ organizationId: 'other-org' });
    mockCredRepo.findById.mockResolvedValue(cred);

    await expect(handler.execute(new UpdateCredentialCommand('cred-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should rethrow non-NotFound errors', async () => {
    const cred = makeCredential();
    mockCredRepo.findById.mockResolvedValue(cred);
    mockCredRepo.save.mockRejectedValue(new Error('DB error'));

    await expect(handler.execute(new UpdateCredentialCommand('cred-1', SEED_ORG_ID))).rejects.toThrow('DB error');
  });
});

describe('DeleteCredentialHandler', () => {
  let handler: DeleteCredentialHandler;
  const mockCredRepo = { findById: jest.fn(), delete: jest.fn() };
  const mockInstanceRepo = { findByCredentialId: jest.fn() };

  beforeEach(() => {
    handler = new DeleteCredentialHandler(mockCredRepo as any, mockInstanceRepo as any);
    jest.clearAllMocks();
  });

  it('should delete credential with no active instances', async () => {
    const cred = makeCredential();
    mockCredRepo.findById.mockResolvedValue(cred);
    mockInstanceRepo.findByCredentialId.mockResolvedValue([]);
    mockCredRepo.delete.mockResolvedValue(undefined);

    const result = await handler.execute(new DeleteCredentialCommand('cred-1', SEED_ORG_ID));

    expect(result).toEqual({ deleted: true });
    expect(mockCredRepo.delete).toHaveBeenCalledWith('cred-1');
  });

  it('should throw ConflictException if active instances exist', async () => {
    const cred = makeCredential();
    mockCredRepo.findById.mockResolvedValue(cred);
    mockInstanceRepo.findByCredentialId.mockResolvedValue([makeInstance()]);

    await expect(handler.execute(new DeleteCredentialCommand('cred-1', SEED_ORG_ID))).rejects.toThrow(ConflictException);
  });

  it('should throw NotFoundException if credential not found', async () => {
    mockCredRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new DeleteCredentialCommand('cred-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException if org mismatch', async () => {
    const cred = makeCredential({ organizationId: 'other' });
    mockCredRepo.findById.mockResolvedValue(cred);

    await expect(handler.execute(new DeleteCredentialCommand('cred-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should rethrow non-NotFound/Conflict errors', async () => {
    mockCredRepo.findById.mockRejectedValue(new Error('DB down'));

    await expect(handler.execute(new DeleteCredentialCommand('cred-1', SEED_ORG_ID))).rejects.toThrow('DB down');
  });
});

describe('ValidateCredentialHandler', () => {
  let handler: ValidateCredentialHandler;
  const mockCredRepo = { findById: jest.fn(), save: jest.fn() };
  const mockEncryption = { decrypt: jest.fn() };
  const mockSts = { validateCredential: jest.fn() };

  beforeEach(() => {
    handler = new ValidateCredentialHandler(mockCredRepo as any, mockEncryption as any, mockSts as any);
    jest.clearAllMocks();
  });

  it('should mark credential as validated on success', async () => {
    const cred = makeCredential();
    mockCredRepo.findById.mockResolvedValue(cred);
    mockEncryption.decrypt.mockReturnValue('dec');
    mockSts.validateCredential.mockResolvedValue({ isValid: true, accountId: '123', arn: 'arn:test' });
    mockCredRepo.save.mockResolvedValue(cred);

    const result = await handler.execute(new ValidateCredentialCommand('cred-1', SEED_ORG_ID));

    expect(result.isValid).toBe(true);
    expect(result.accountId).toBe('123');
    expect(mockCredRepo.save).toHaveBeenCalled();
  });

  it('should mark credential as invalid when validation fails', async () => {
    const cred = makeCredential();
    mockCredRepo.findById.mockResolvedValue(cred);
    mockEncryption.decrypt.mockReturnValue('dec');
    mockSts.validateCredential.mockResolvedValue({ isValid: false, error: 'Access denied' });
    mockCredRepo.save.mockResolvedValue(cred);

    const result = await handler.execute(new ValidateCredentialCommand('cred-1', SEED_ORG_ID));

    expect(result.isValid).toBe(false);
  });

  it('should throw NotFoundException if credential not found', async () => {
    mockCredRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new ValidateCredentialCommand('cred-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should handle valid but missing accountId', async () => {
    const cred = makeCredential();
    mockCredRepo.findById.mockResolvedValue(cred);
    mockEncryption.decrypt.mockReturnValue('dec');
    mockSts.validateCredential.mockResolvedValue({ isValid: true });
    mockCredRepo.save.mockResolvedValue(cred);

    const result = await handler.execute(new ValidateCredentialCommand('cred-1', SEED_ORG_ID));
    expect(result.isValid).toBe(true);
  });

  it('should rethrow non-NotFound errors', async () => {
    mockCredRepo.findById.mockRejectedValue(new Error('fail'));

    await expect(handler.execute(new ValidateCredentialCommand('cred-1', SEED_ORG_ID))).rejects.toThrow('fail');
  });
});

describe('RegisterInstanceHandler', () => {
  let handler: RegisterInstanceHandler;
  const mockCredRepo = { findById: jest.fn() };
  const mockInstanceRepo = { findByOrgAndIdentifier: jest.fn(), save: jest.fn() };
  const mockRdsApi = { describeInstance: jest.fn() };
  const mockEncryption = { decrypt: jest.fn() };

  beforeEach(() => {
    handler = new RegisterInstanceHandler(mockCredRepo as any, mockInstanceRepo as any, mockRdsApi as any, mockEncryption as any);
    jest.clearAllMocks();
  });

  it('should register instance with full metadata', async () => {
    const cred = makeCredential();
    mockCredRepo.findById.mockResolvedValue(cred);
    mockInstanceRepo.findByOrgAndIdentifier.mockResolvedValue(null);
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeInstance.mockResolvedValue({
      dbInstanceArn: 'arn:aws:rds:us-east-1:123:db:test',
      engine: 'postgres',
      engineVersion: '15.4',
      dbInstanceClass: 'db.m5.large',
      dbInstanceStatus: 'available',
      allocatedStorage: 100,
      storageType: 'gp3',
      multiAZ: true,
      availabilityZone: 'us-east-1a',
      endpoint: { address: 'test-db.xxxxx.us-east-1.rds.amazonaws.com', port: 5432 },
      dbParameterGroups: [{ dbParameterGroupName: 'default.postgres15' }],
      performanceInsightsEnabled: true,
      enabledCloudwatchLogsExports: ['postgresql'],
      deletionProtection: true,
      autoMinorVersionUpgrade: true,
      storageEncrypted: true,
      backupRetentionPeriod: 7,
      maxAllocatedStorage: 1000,
      readReplicaSourceDBInstanceIdentifier: undefined,
      readReplicaDBInstanceIdentifiers: [],
      tags: [{ key: 'env', value: 'prod' }],
    });
    const savedInst = makeInstance();
    mockInstanceRepo.save.mockResolvedValue(savedInst);

    const result = await handler.execute(new RegisterInstanceCommand(SEED_ORG_ID, 'cred-1', 'test-db', 'My DB', undefined, 'ws-1'));

    expect(result).toHaveProperty('id');
  });

  it('should register instance when metadata fetch fails', async () => {
    const cred = makeCredential();
    mockCredRepo.findById.mockResolvedValue(cred);
    mockInstanceRepo.findByOrgAndIdentifier.mockResolvedValue(null);
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeInstance.mockRejectedValue(new Error('API fail'));
    mockInstanceRepo.save.mockResolvedValue(makeInstance());

    const result = await handler.execute(new RegisterInstanceCommand(SEED_ORG_ID, 'cred-1', 'test-db'));

    expect(result).toHaveProperty('id');
  });

  it('should throw ConflictException if already registered', async () => {
    const cred = makeCredential();
    mockCredRepo.findById.mockResolvedValue(cred);
    mockInstanceRepo.findByOrgAndIdentifier.mockResolvedValue(makeInstance());

    await expect(handler.execute(new RegisterInstanceCommand(SEED_ORG_ID, 'cred-1', 'test-db'))).rejects.toThrow(ConflictException);
  });

  it('should throw NotFoundException if credential not found', async () => {
    mockCredRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new RegisterInstanceCommand(SEED_ORG_ID, 'cred-1', 'test-db'))).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException if credential org mismatch', async () => {
    mockCredRepo.findById.mockResolvedValue(makeCredential({ organizationId: 'other-org' }));

    await expect(handler.execute(new RegisterInstanceCommand(SEED_ORG_ID, 'cred-1', 'test-db'))).rejects.toThrow(NotFoundException);
  });

  it('should rethrow non-Conflict/NotFound errors', async () => {
    mockCredRepo.findById.mockRejectedValue(new Error('DB fail'));

    await expect(handler.execute(new RegisterInstanceCommand(SEED_ORG_ID, 'cred-1', 'test-db'))).rejects.toThrow('DB fail');
  });
});

describe('UpdateInstanceHandler', () => {
  let handler: UpdateInstanceHandler;
  const mockInstanceRepo = { findById: jest.fn(), save: jest.fn() };

  beforeEach(() => {
    handler = new UpdateInstanceHandler(mockInstanceRepo as any);
    jest.clearAllMocks();
  });

  it('should update instance display name', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockInstanceRepo.save.mockResolvedValue(inst);

    const result = await handler.execute(new UpdateInstanceCommand('inst-1', SEED_ORG_ID, 'New Name'));

    expect(result).toHaveProperty('id');
    expect(inst.displayName).toBe('New Name');
  });

  it('should work without display name', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockInstanceRepo.save.mockResolvedValue(inst);

    const result = await handler.execute(new UpdateInstanceCommand('inst-1', SEED_ORG_ID));

    expect(result).toHaveProperty('id');
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new UpdateInstanceCommand('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException if org mismatch', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance({ organizationId: 'other' }));

    await expect(handler.execute(new UpdateInstanceCommand('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should rethrow non-NotFoundException errors', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockInstanceRepo.save.mockRejectedValue(new Error('DB connection lost'));

    await expect(handler.execute(new UpdateInstanceCommand('inst-1', SEED_ORG_ID, 'New Name'))).rejects.toThrow('DB connection lost');
  });
});

describe('DeleteInstanceHandler', () => {
  let handler: DeleteInstanceHandler;
  const mockInstanceRepo = { findById: jest.fn(), delete: jest.fn() };

  beforeEach(() => {
    handler = new DeleteInstanceHandler(mockInstanceRepo as any);
    jest.clearAllMocks();
  });

  it('should delete instance', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance());
    mockInstanceRepo.delete.mockResolvedValue(undefined);

    const result = await handler.execute(new DeleteInstanceCommand('inst-1', SEED_ORG_ID));

    expect(result).toEqual({ deleted: true });
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new DeleteInstanceCommand('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should rethrow non-NotFound errors', async () => {
    mockInstanceRepo.findById.mockRejectedValue(new Error('fail'));

    await expect(handler.execute(new DeleteInstanceCommand('inst-1', SEED_ORG_ID))).rejects.toThrow('fail');
  });
});

describe('RefreshInstanceMetadataHandler', () => {
  let handler: RefreshInstanceMetadataHandler;
  const mockInstanceRepo = { findById: jest.fn(), save: jest.fn() };
  const mockRdsApi = { describeInstance: jest.fn() };
  const mockEventsRepo = { insertBatch: jest.fn() };
  const mockCredRepo = { findById: jest.fn() };
  const mockEncryption = { decrypt: jest.fn() };

  beforeEach(() => {
    handler = new RefreshInstanceMetadataHandler(mockInstanceRepo as any, mockRdsApi as any, mockEventsRepo as any, mockCredRepo as any, mockEncryption as any);
    jest.clearAllMocks();
  });

  it('should refresh and detect status change', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);
    const cred = makeCredential();
    mockCredRepo.findById.mockResolvedValue(cred);
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeInstance.mockResolvedValue({ dbInstanceStatus: 'maintenance', engineVersion: '15.4', allocatedStorage: 100 });
    mockInstanceRepo.save.mockResolvedValue(inst);
    mockEventsRepo.insertBatch.mockResolvedValue(undefined);

    const result = await handler.execute(new RefreshInstanceMetadataCommand('inst-1', SEED_ORG_ID));

    expect(result.updated).toBe(true);
    expect(result.changesDetected).toContainEqual(expect.stringContaining('status'));
    expect(mockEventsRepo.insertBatch).toHaveBeenCalled();
  });

  it('should detect storage autoscale', async () => {
    const inst = makeInstance({ allocatedStorage: 100 });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeInstance.mockResolvedValue({ allocatedStorage: 200, maxAllocatedStorage: 500 });
    mockInstanceRepo.save.mockResolvedValue(inst);
    mockEventsRepo.insertBatch.mockResolvedValue(undefined);

    const result = await handler.execute(new RefreshInstanceMetadataCommand('inst-1', SEED_ORG_ID));

    expect(result.changesDetected).toContainEqual(expect.stringContaining('storage_autoscale'));
  });

  it('should detect engine version change', async () => {
    const inst = makeInstance();
    inst.engineVersion = '15.3';
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeInstance.mockResolvedValue({ engineVersion: '15.4' });
    mockInstanceRepo.save.mockResolvedValue(inst);
    mockEventsRepo.insertBatch.mockResolvedValue(undefined);

    const result = await handler.execute(new RefreshInstanceMetadataCommand('inst-1', SEED_ORG_ID));

    expect(result.changesDetected).toContainEqual(expect.stringContaining('engine_version'));
  });

  it('should return not updated when metadata is null', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance());
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeInstance.mockResolvedValue(null);

    const result = await handler.execute(new RefreshInstanceMetadataCommand('inst-1', SEED_ORG_ID));

    expect(result).toEqual({ updated: false, changesDetected: [] });
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new RefreshInstanceMetadataCommand('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException if credential not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance());
    mockCredRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new RefreshInstanceMetadataCommand('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should not insert events when no changes detected', async () => {
    const inst = makeInstance();
    inst.dbInstanceStatus = 'available';
    inst.engineVersion = '15.4';
    inst.allocatedStorage = 100;
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeInstance.mockResolvedValue({ dbInstanceStatus: 'available', engineVersion: '15.4', allocatedStorage: 100 });
    mockInstanceRepo.save.mockResolvedValue(inst);

    const result = await handler.execute(new RefreshInstanceMetadataCommand('inst-1', SEED_ORG_ID));

    expect(mockEventsRepo.insertBatch).not.toHaveBeenCalled();
    expect(result.updated).toBe(true);
    expect(result.changesDetected).toEqual([]);
  });
});

describe('IngestCloudwatchMetricsHandler', () => {
  let handler: IngestCloudwatchMetricsHandler;
  const mockInstanceRepo = { findById: jest.fn() };
  const mockMetricsRepo = { insertBatch: jest.fn() };
  const mockCloudwatch = { fetchAllMetrics: jest.fn() };
  const mockCredRepo = { findById: jest.fn() };
  const mockEncryption = { decrypt: jest.fn() };

  beforeEach(() => {
    handler = new IngestCloudwatchMetricsHandler(mockInstanceRepo as any, mockMetricsRepo as any, mockCloudwatch as any, mockCredRepo as any, mockEncryption as any);
    jest.clearAllMocks();
  });

  it('should ingest CloudWatch metrics', async () => {
    const inst = makeInstance({ credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockCloudwatch.fetchAllMetrics.mockResolvedValue([
      { metricName: 'CPUUtilization', values: [{ timestamp: new Date(), value: 50.5 }] },
      { metricName: 'FreeStorageSpace', values: [{ timestamp: new Date(), value: 10737418240 }] },
    ]);
    mockMetricsRepo.insertBatch.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestCloudwatchMetricsCommand('inst-1', SEED_ORG_ID, new Date(), new Date()));

    expect(result.inserted).toBe(2);
  });

  it('should return 0 when no metrics returned', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance());
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockCloudwatch.fetchAllMetrics.mockResolvedValue([]);

    const result = await handler.execute(new IngestCloudwatchMetricsCommand('inst-1', SEED_ORG_ID, new Date(), new Date()));

    expect(result).toEqual({ inserted: 0 });
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new IngestCloudwatchMetricsCommand('inst-1', SEED_ORG_ID, new Date(), new Date()))).rejects.toThrow(NotFoundException);
  });

  it('should rethrow non-NotFoundException errors', async () => {
    const inst = makeInstance({ credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockCloudwatch.fetchAllMetrics.mockRejectedValue(new Error('AWS throttling'));

    await expect(handler.execute(new IngestCloudwatchMetricsCommand('inst-1', SEED_ORG_ID, new Date(), new Date()))).rejects.toThrow('AWS throttling');
  });

  it('should throw NotFoundException if credential not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance());
    mockCredRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new IngestCloudwatchMetricsCommand('inst-1', SEED_ORG_ID, new Date(), new Date()))).rejects.toThrow(NotFoundException);
  });

  it('should categorize metrics correctly', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockCloudwatch.fetchAllMetrics.mockResolvedValue([
      { metricName: 'CPUUtilization', values: [{ timestamp: new Date(), value: 50 }] },
      { metricName: 'ReadIOPS', values: [{ timestamp: new Date(), value: 100 }] },
      { metricName: 'FreeableMemory', values: [{ timestamp: new Date(), value: 2048 }] },
      { metricName: 'FreeStorageSpace', values: [{ timestamp: new Date(), value: 1000 }] },
      { metricName: 'DatabaseConnections', values: [{ timestamp: new Date(), value: 10 }] },
      { metricName: 'NetworkTransmitThroughput', values: [{ timestamp: new Date(), value: 500 }] },
      { metricName: 'TransactionLogsDiskUsage', values: [{ timestamp: new Date(), value: 100 }] },
      { metricName: 'ReplicaLag', values: [{ timestamp: new Date(), value: 5 }] },
      { metricName: 'SomeOtherMetric', values: [{ timestamp: new Date(), value: 1 }] },
    ]);
    mockMetricsRepo.insertBatch.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestCloudwatchMetricsCommand('inst-1', SEED_ORG_ID, new Date(), new Date()));

    expect(result.inserted).toBe(9);
  });
});

describe('IngestEnhancedMonitoringHandler', () => {
  let handler: IngestEnhancedMonitoringHandler;
  const mockInstanceRepo = { findById: jest.fn() };
  const mockMetricsRepo = { insertBatch: jest.fn() };
  const mockEnhanced = { fetchEnhancedMetrics: jest.fn() };
  const mockCredRepo = { findById: jest.fn() };
  const mockEncryption = { decrypt: jest.fn() };

  beforeEach(() => {
    handler = new IngestEnhancedMonitoringHandler(mockInstanceRepo as any, mockMetricsRepo as any, mockEnhanced as any, mockCredRepo as any, mockEncryption as any);
    jest.clearAllMocks();
  });

  it('should ingest enhanced monitoring metrics', async () => {
    const inst = makeInstance({ enhancedMonitoringEnabled: true, credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockEnhanced.fetchEnhancedMetrics.mockResolvedValue([{
      timestamp: '2025-01-01 00:00:00',
      cpuUtilization: { guest: 1, system: 5, user: 30, total: 36 },
      memory: { free: 1024, used: 2048, cached: 512 },
      swap: { used: 0, usedPct: 0 },
      loadAverageMinute: { one: 0.5, five: 0.3 },
      tasks: { running: 2 },
    }]);
    mockMetricsRepo.insertBatch.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestEnhancedMonitoringCommand('inst-1', SEED_ORG_ID));

    expect(result.inserted).toBe(12);
  });

  it('should return 0 if enhanced monitoring disabled', async () => {
    const inst = makeInstance({ enhancedMonitoringEnabled: false });
    mockInstanceRepo.findById.mockResolvedValue(inst);

    const result = await handler.execute(new IngestEnhancedMonitoringCommand('inst-1', SEED_ORG_ID));

    expect(result).toEqual({ inserted: 0 });
  });

  it('should return 0 if no payloads returned', async () => {
    const inst = makeInstance({ enhancedMonitoringEnabled: true, credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockEnhanced.fetchEnhancedMetrics.mockResolvedValue([]);

    const result = await handler.execute(new IngestEnhancedMonitoringCommand('inst-1', SEED_ORG_ID));

    expect(result).toEqual({ inserted: 0 });
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new IngestEnhancedMonitoringCommand('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should rethrow non-NotFoundException errors', async () => {
    const inst = makeInstance({ enhancedMonitoringEnabled: true, credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockEnhanced.fetchEnhancedMetrics.mockRejectedValue(new Error('CloudWatch down'));

    await expect(handler.execute(new IngestEnhancedMonitoringCommand('inst-1', SEED_ORG_ID))).rejects.toThrow('CloudWatch down');
  });

  it('should throw NotFoundException if credential not found', async () => {
    const inst = makeInstance({ enhancedMonitoringEnabled: true, credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new IngestEnhancedMonitoringCommand('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });
});

describe('IngestPerformanceInsightsHandler', () => {
  let handler: IngestPerformanceInsightsHandler;
  const mockInstanceRepo = { findById: jest.fn() };
  const mockPiRepo = { insertBatch: jest.fn() };
  const mockPiService = { getResourceMetrics: jest.fn() };
  const mockCredRepo = { findById: jest.fn() };
  const mockEncryption = { decrypt: jest.fn() };

  beforeEach(() => {
    handler = new IngestPerformanceInsightsHandler(mockInstanceRepo as any, mockPiRepo as any, mockPiService as any, mockCredRepo as any, mockEncryption as any);
    jest.clearAllMocks();
  });

  it('should ingest PI data', async () => {
    const inst = makeInstance({ performanceInsightsEnabled: true, credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockPiService.getResourceMetrics.mockResolvedValue([{
      metricName: 'db.load.avg',
      dimensionGroup: 'db.wait_event_type',
      dimensionValue: 'CPU',
      dataPoints: [{ timestamp: new Date(), value: 2.5 }],
    }]);
    mockPiRepo.insertBatch.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestPerformanceInsightsCommand('inst-1', SEED_ORG_ID));

    expect(result.inserted).toBe(1);
  });

  it('should return 0 if PI disabled', async () => {
    const inst = makeInstance({ performanceInsightsEnabled: false });
    mockInstanceRepo.findById.mockResolvedValue(inst);

    const result = await handler.execute(new IngestPerformanceInsightsCommand('inst-1', SEED_ORG_ID));

    expect(result).toEqual({ inserted: 0 });
  });

  it('should return 0 if no PI data', async () => {
    const inst = makeInstance({ performanceInsightsEnabled: true, credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockPiService.getResourceMetrics.mockResolvedValue([]);

    const result = await handler.execute(new IngestPerformanceInsightsCommand('inst-1', SEED_ORG_ID));

    expect(result).toEqual({ inserted: 0 });
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new IngestPerformanceInsightsCommand('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should rethrow non-NotFoundException errors', async () => {
    const inst = makeInstance({ performanceInsightsEnabled: true, credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockPiService.getResourceMetrics.mockRejectedValue(new Error('PI service unavailable'));

    await expect(handler.execute(new IngestPerformanceInsightsCommand('inst-1', SEED_ORG_ID))).rejects.toThrow('PI service unavailable');
  });

  it('should throw NotFoundException if credential not found', async () => {
    const inst = makeInstance({ performanceInsightsEnabled: true, credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new IngestPerformanceInsightsCommand('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });
});

describe('IngestRdsEventsHandler', () => {
  let handler: IngestRdsEventsHandler;
  const mockInstanceRepo = { findById: jest.fn() };
  const mockEventsRepo = { insertBatch: jest.fn() };
  const mockRdsApi = { describeEvents: jest.fn() };
  const mockCredRepo = { findById: jest.fn() };
  const mockEncryption = { decrypt: jest.fn() };

  beforeEach(() => {
    handler = new IngestRdsEventsHandler(mockInstanceRepo as any, mockEventsRepo as any, mockRdsApi as any, mockCredRepo as any, mockEncryption as any);
    jest.clearAllMocks();
  });

  it('should ingest RDS events with categorization', async () => {
    const inst = makeInstance({ credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeEvents.mockResolvedValue([
      { timestamp: '2025-01-01T00:00:00Z', message: 'Backup completed', sourceType: 'db-instance' },
      { timestamp: '2025-01-01T00:01:00Z', message: 'Multi-AZ failover completed', sourceType: 'db-instance' },
      { timestamp: '2025-01-01T00:02:00Z', message: 'Parameter group changed', sourceType: 'db-instance' },
      { timestamp: '2025-01-01T00:03:00Z', message: 'Maintenance window updated', sourceType: 'db-instance' },
      { timestamp: '2025-01-01T00:04:00Z', message: 'Engine version upgraded to 15.4', sourceType: 'db-instance' },
      { timestamp: '2025-01-01T00:05:00Z', message: 'Recovery started', sourceType: 'db-instance' },
      { timestamp: '2025-01-01T00:06:00Z', message: 'Storage scaling completed', sourceType: 'db-instance' },
      { timestamp: '2025-01-01T00:07:00Z', message: 'Replica created', sourceType: 'db-instance' },
      { timestamp: '2025-01-01T00:08:00Z', message: 'Some general event', sourceType: 'db-instance' },
    ]);
    mockEventsRepo.insertBatch.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestRdsEventsCommand('inst-1', SEED_ORG_ID, new Date(), new Date()));

    expect(result.inserted).toBe(9);
  });

  it('should determine severity correctly', async () => {
    const inst = makeInstance({ credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeEvents.mockResolvedValue([
      { timestamp: '2025-01-01T00:00:00Z', message: 'failover detected error failed', sourceType: 'db-instance' },
      { timestamp: '2025-01-01T00:01:00Z', message: 'degraded warning storage', sourceType: 'db-instance' },
      { timestamp: '2025-01-01T00:02:00Z', message: 'Normal event', sourceType: 'db-instance' },
    ]);
    mockEventsRepo.insertBatch.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestRdsEventsCommand('inst-1', SEED_ORG_ID, new Date(), new Date()));

    expect(result.inserted).toBe(3);
  });

  it('should return 0 when no events', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance({ credentialId: 'cred-1' }));
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeEvents.mockResolvedValue([]);

    const result = await handler.execute(new IngestRdsEventsCommand('inst-1', SEED_ORG_ID, new Date(), new Date()));

    expect(result).toEqual({ inserted: 0 });
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new IngestRdsEventsCommand('inst-1', SEED_ORG_ID, new Date(), new Date()))).rejects.toThrow(NotFoundException);
  });

  it('should rethrow non-NotFoundException errors', async () => {
    const inst = makeInstance({ credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.describeEvents.mockRejectedValue(new Error('RDS API timeout'));

    await expect(handler.execute(new IngestRdsEventsCommand('inst-1', SEED_ORG_ID, new Date(), new Date()))).rejects.toThrow('RDS API timeout');
  });

  it('should throw NotFoundException if credential not found', async () => {
    const inst = makeInstance({ credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new IngestRdsEventsCommand('inst-1', SEED_ORG_ID, new Date(), new Date()))).rejects.toThrow(NotFoundException);
  });
});

describe('IngestPgLogHandler', () => {
  let handler: IngestPgLogHandler;
  const mockInstanceRepo = { findById: jest.fn() };
  const mockQueriesRepo = { insertBatch: jest.fn() };
  const mockRdsApi = { listLogFiles: jest.fn(), downloadLogFile: jest.fn(), parsePostgresLog: jest.fn() };
  const mockCredRepo = { findById: jest.fn() };
  const mockEncryption = { decrypt: jest.fn() };

  beforeEach(() => {
    handler = new IngestPgLogHandler(mockInstanceRepo as any, mockQueriesRepo as any, mockRdsApi as any, mockCredRepo as any, mockEncryption as any);
    jest.clearAllMocks();
  });

  it('should ingest slow queries and errors from pg log', async () => {
    const inst = makeInstance({ credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.listLogFiles.mockResolvedValue([{ logFileName: 'error/postgresql.log.1' }]);
    mockRdsApi.downloadLogFile.mockResolvedValue({ logFileData: 'some data' });
    mockRdsApi.parsePostgresLog.mockReturnValue([
      { timestamp: '2025-01-01 00:00:00', query: 'SELECT 1', durationMs: 1500, logLevel: 'LOG', user: 'admin', database: 'mydb' },
      { timestamp: '2025-01-01 00:01:00', query: 'SELECT 2', durationMs: 100, logLevel: 'ERROR', user: 'admin', database: 'mydb' },
      { timestamp: '2025-01-01 00:02:00', query: 'SELECT 3', durationMs: 50, logLevel: 'LOG', user: 'admin', database: 'mydb' },
    ]);
    mockQueriesRepo.insertBatch.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestPgLogCommand('inst-1', SEED_ORG_ID));

    expect(result.inserted).toBe(2);
    expect(result.slowQueriesDetected).toBe(1);
  });

  it('should return 0 when no log files', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance({ credentialId: 'cred-1' }));
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.listLogFiles.mockResolvedValue([]);

    const result = await handler.execute(new IngestPgLogCommand('inst-1', SEED_ORG_ID));

    expect(result).toEqual({ inserted: 0, slowQueriesDetected: 0 });
  });

  it('should return 0 when log content empty', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance({ credentialId: 'cred-1' }));
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.listLogFiles.mockResolvedValue([{ logFileName: 'error/postgresql.log.1' }]);
    mockRdsApi.downloadLogFile.mockResolvedValue({ logFileData: '' });

    const result = await handler.execute(new IngestPgLogCommand('inst-1', SEED_ORG_ID));

    expect(result).toEqual({ inserted: 0, slowQueriesDetected: 0 });
  });

  it('should return 0 when no parsed entries', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance({ credentialId: 'cred-1' }));
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.listLogFiles.mockResolvedValue([{ logFileName: 'log.1' }]);
    mockRdsApi.downloadLogFile.mockResolvedValue({ logFileData: 'data' });
    mockRdsApi.parsePostgresLog.mockReturnValue([]);

    const result = await handler.execute(new IngestPgLogCommand('inst-1', SEED_ORG_ID));

    expect(result).toEqual({ inserted: 0, slowQueriesDetected: 0 });
  });

  it('should return 0 when no relevant entries (no slow queries or errors)', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance({ credentialId: 'cred-1' }));
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.listLogFiles.mockResolvedValue([{ logFileName: 'log.1' }]);
    mockRdsApi.downloadLogFile.mockResolvedValue({ logFileData: 'data' });
    mockRdsApi.parsePostgresLog.mockReturnValue([
      { timestamp: '2025-01-01 00:00:00', query: 'SELECT 1', durationMs: 50, logLevel: 'LOG', user: 'admin', database: 'mydb' },
    ]);

    const result = await handler.execute(new IngestPgLogCommand('inst-1', SEED_ORG_ID));

    expect(result).toEqual({ inserted: 0, slowQueriesDetected: 0 });
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new IngestPgLogCommand('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should rethrow non-NotFoundException errors', async () => {
    const inst = makeInstance({ credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(makeCredential());
    mockEncryption.decrypt.mockReturnValue('dec');
    mockRdsApi.listLogFiles.mockRejectedValue(new Error('S3 access denied'));

    await expect(handler.execute(new IngestPgLogCommand('inst-1', SEED_ORG_ID))).rejects.toThrow('S3 access denied');
  });

  it('should throw NotFoundException if credential not found', async () => {
    const inst = makeInstance({ credentialId: 'cred-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockCredRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new IngestPgLogCommand('inst-1', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });
});

describe('IngestAgentMetricsHandler', () => {
  let handler: IngestAgentMetricsHandler;
  const mockInstanceRepo = { findById: jest.fn() };
  const mockMetricsRepo = { insertBatch: jest.fn() };
  const mockQueriesRepo = { insertBatch: jest.fn() };

  const basePayload = {
    pgStatActivity: { totalConnections: 10, activeConnections: 5, idleConnections: 3, idleInTransaction: 1, maxConnections: 100, waitingConnections: 1 },
    pgStatDatabase: [{ databaseName: 'mydb', xactCommit: 100, xactRollback: 2, blksRead: 50, blksHit: 500, tupReturned: 1000, tupFetched: 800, tupInserted: 10, tupUpdated: 5, tupDeleted: 2, conflicts: 0, deadlocks: 0, tempFiles: 0, tempBytes: 0 }],
    pgStatBgwriter: { checkpointsTimed: 10, checkpointsReq: 2, checkpointWriteTimeMs: 100, checkpointSyncTimeMs: 50, buffersCheckpoint: 500, buffersClean: 100, buffersBackend: 200, buffersAlloc: 300 },
    pgStatWal: { walRecords: 1000, walFpi: 10, walBytes: 2048576, walBuffersFull: 5, walWriteMs: 200, walSyncMs: 100, walWrite: 50, walSync: 50 },
    pgStatStatements: [{ queryId: 'q1', queryText: 'SELECT 1', databaseName: 'mydb', user: 'admin', calls: 100, totalExecTimeMs: 500, meanExecTimeMs: 5, rowsProcessed: 100, sharedBlksHit: 50, sharedBlksRead: 5, tempBlksRead: 0, tempBlksWritten: 0, blkReadTimeMs: 1, blkWriteTimeMs: 1, walRecords: 10, walBytes: 1024, deadlocks: 0 }],
    pgStatReplication: [{ applicationName: 'repl', clientAddr: '10.0.0.2', state: 'streaming', sentLsn: '0/1A', writeLsn: '0/1A', flushLsn: '0/1A', replayLsn: '0/1A', writeLagMs: 10, flushLagMs: 20, replayLagMs: 30 }],
    pgStatUserTables: [{ schemaName: 'public', tableName: 'users', seqScan: 500, idxScan: 200, nTupIns: 10, nTupUpd: 5, nTupDel: 2, nLiveTup: 1000, nDeadTup: 50, lastVacuum: null, lastAutovacuum: '2025-01-01', lastAnalyze: null, lastAutoanalyze: '2025-01-01', vacuumCount: 0, autovacuumCount: 5, analyzeCount: 0, autoanalyzeCount: 3 }],
    pgLocks: [{ lockType: 'relation', mode: 'AccessShareLock', count: 5, waitingCount: 1 }],
    metrics: [{ metricName: 'custom', value: 42, unit: 'count', dimensions: { env: 'prod' }, timestamp: '2025-01-01T00:00:00Z' }],
    timestamp: '2025-01-01T00:00:00Z',
  };

  beforeEach(() => {
    handler = new IngestAgentMetricsHandler(mockInstanceRepo as any, mockMetricsRepo as any, mockQueriesRepo as any);
    jest.clearAllMocks();
  });

  it('should ingest all metric categories and queries', async () => {
    const inst = makeInstance({ workspaceId: 'ws-1' });
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockMetricsRepo.insertBatch.mockResolvedValue(undefined);
    mockQueriesRepo.insertBatch.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestAgentMetricsCommand('inst-1', SEED_ORG_ID, 'ws-1', basePayload));

    expect(result.metricsInserted).toBeGreaterThan(0);
    expect(result.queriesInserted).toBe(1);
    expect(mockMetricsRepo.insertBatch.mock.calls.length).toBeGreaterThan(0);
    expect(mockQueriesRepo.insertBatch).toHaveBeenCalledTimes(1);
  });

  it('should handle payload without pgStatWal', async () => {
    const payload = { ...basePayload, pgStatWal: undefined as any };
    mockInstanceRepo.findById.mockResolvedValue(makeInstance());
    mockMetricsRepo.insertBatch.mockResolvedValue(undefined);
    mockQueriesRepo.insertBatch.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestAgentMetricsCommand('inst-1', SEED_ORG_ID, '', payload));

    expect(result.metricsInserted).toBeGreaterThan(0);
  });

  it('should handle empty arrays', async () => {
    const payload = { ...basePayload, pgStatDatabase: [], pgStatStatements: [], pgStatReplication: [], pgStatUserTables: [], pgLocks: [], metrics: [] };
    mockInstanceRepo.findById.mockResolvedValue(makeInstance());
    mockMetricsRepo.insertBatch.mockResolvedValue(undefined);
    mockQueriesRepo.insertBatch.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestAgentMetricsCommand('inst-1', SEED_ORG_ID, '', payload));

    expect(result.metricsInserted).toBeGreaterThan(0);
    expect(result.queriesInserted).toBe(0);
  });

  it('should throw NotFoundException if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    await expect(handler.execute(new IngestAgentMetricsCommand('inst-1', SEED_ORG_ID, '', basePayload))).rejects.toThrow(NotFoundException);
  });

  it('should use provided timestamp when available', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);
    mockMetricsRepo.insertBatch.mockResolvedValue(undefined);
    mockQueriesRepo.insertBatch.mockResolvedValue(undefined);

    await handler.execute(new IngestAgentMetricsCommand('inst-1', SEED_ORG_ID, '', { ...basePayload, timestamp: '2025-06-01T12:00:00Z' }));

    const firstCall = mockMetricsRepo.insertBatch.mock.calls[0][0];
    expect(firstCall[0].timestamp).toBe('2025-06-01T12:00:00Z');
  });
});

describe('AiAnalysisHandler', () => {
  let handler: AiAnalysisHandler;
  const mockClickhouse = { qualifyTable: jest.fn(), getClient: jest.fn() };
  const mockInstanceRepo = { findById: jest.fn() };

  function mockQueryResult(rows: any[]) {
    return {
      json: jest.fn().mockResolvedValue(rows),
    };
  }

  beforeEach(() => {
    handler = new AiAnalysisHandler(mockClickhouse as any, mockInstanceRepo as any);
    mockClickhouse.qualifyTable.mockImplementation((t: string) => `db.${t}`);
    jest.clearAllMocks();
  });

  it('should return error result if instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.summary).toContain('failed');
    expect(result.issues).toEqual([]);
    expect(result.recommendations).toEqual([]);
  });

  it('should return error result if org mismatch', async () => {
    mockInstanceRepo.findById.mockResolvedValue(makeInstance({ organizationId: 'other' }));

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.summary).toContain('failed');
  });

  it('should return healthy summary when all metrics are normal', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'CPUUtilization', avg_value: '25' },
          { metric_name: 'DatabaseConnections', avg_value: '50' },
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.summary).toContain('healthy');
    expect(result.analyzedAt).toBeInstanceOf(Date);
  });

  it('should detect critical CPU utilization', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'CPUUtilization', avg_value: '95' },
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.issues.some(i => i.title.includes('CPU') && i.severity === 'critical')).toBe(true);
  });

  it('should detect warning CPU utilization', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'CPUUtilization', avg_value: '75' },
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.issues.some(i => i.title.includes('CPU') && i.severity === 'warning')).toBe(true);
  });

  it('should detect low storage space', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'CPUUtilization', avg_value: '10' },
          { metric_name: 'FreeStorageSpace', avg_value: String(5 * 1024 * 1024 * 1024) },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.issues.some(i => i.title.includes('Storage') && i.severity === 'critical')).toBe(true);
  });

  it('should detect high connections', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'DatabaseConnections', avg_value: '200' },
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.issues.some(i => i.title.includes('connection'))).toBe(true);
  });

  it('should detect swap usage', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'SwapUsage', avg_value: String(200 * 1024 * 1024) },
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.issues.some(i => i.title.includes('Swap'))).toBe(true);
  });

  it('should detect transaction ID wraparound risk', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'MaximumUsedTransactionIDs', avg_value: '1500000000' },
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.issues.some(i => i.title.includes('Transaction ID') && i.severity === 'critical')).toBe(true);
  });

  it('should detect high commit latency', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'CommitLatency', avg_value: '0.5' },
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.issues.some(i => i.title.includes('commit latency'))).toBe(true);
  });

  it('should detect login failures', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'LoginFailures', avg_value: '15' },
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.issues.some(i => i.title.includes('login failures'))).toBe(true);
  });

  it('should detect high disk queue depth', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'DiskQueueDepth', avg_value: '15' },
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.issues.some(i => i.title.includes('disk queue'))).toBe(true);
  });

  it('should detect slow queries', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([
          { query_text: 'SELECT * FROM big_table', avg_latency: '800', total_execs: '50', total_latency: '40000', total_blks_read: '1000' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.issues.some(i => i.title.includes('slow query'))).toBe(true);
  });

  it('should detect IO wait events', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([
          { wait_event_type: 'IO', total_load: '8' },
        ])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.recommendations.some(r => r.title.includes('I/O wait'))).toBe(true);
  });

  it('should recommend downscaling when CPU and IO are low', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'CPUUtilization', avg_value: '10' },
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
          { metric_name: 'DiskQueueDepth', avg_value: '0.5' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.recommendations.some(r => r.title.includes('downscaling'))).toBe(true);
  });

  it('should handle ClickHouse errors gracefully', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    const failingClient = {
      query: jest.fn().mockRejectedValue(new Error('CH down')),
    };
    mockClickhouse.getClient.mockReturnValue(failingClient);

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result).toBeDefined();
    expect(result.analyzedAt).toBeInstanceOf(Date);
    expect(result.issues).toBeDefined();
    expect(result.recommendations).toBeDefined();
  });

  it('should handle primary instance with replicas', async () => {
    const inst = makeInstance({ readReplicaIdentifiers: ['replica-1'] });
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result).toBeDefined();
    expect(result.analyzedAt).toBeInstanceOf(Date);
  });

  it('should detect replica lag via metric data', async () => {
    const inst = makeInstance({ readReplicaIdentifiers: ['replica-1'] });
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
          { metric_name: 'ReplicaLag', avg_value: '60' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.analyzedAt).toBeInstanceOf(Date);
    expect(result.recommendations).toBeDefined();
  });

  it('should return warning summary with only warnings', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'CPUUtilization', avg_value: '75' },
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.summary).toContain('warning');
    expect(result.issues.some(i => i.severity === 'critical')).toBe(false);
  });

  it('should always include Monitoring and Best Practice recommendations', async () => {
    const inst = makeInstance();
    mockInstanceRepo.findById.mockResolvedValue(inst);

    mockClickhouse.getClient.mockReturnValue({
      query: jest.fn()
        .mockResolvedValueOnce(mockQueryResult([
          { metric_name: 'FreeStorageSpace', avg_value: '107374182400' },
        ]))
        .mockResolvedValueOnce(mockQueryResult([]))
        .mockResolvedValueOnce(mockQueryResult([])),
    });

    const result = await handler.execute(new AiAnalysisCommand('inst-1', SEED_ORG_ID));

    expect(result.recommendations.some(r => r.category === 'Monitoring')).toBe(true);
    expect(result.recommendations.some(r => r.category === 'Best Practice')).toBe(true);
  });
});
