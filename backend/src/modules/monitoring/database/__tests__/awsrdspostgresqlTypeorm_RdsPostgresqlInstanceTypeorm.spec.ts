import { RdsPostgresqlInstanceTypeOrmEntity } from '../db-aws-rds-postgresql/infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-entity';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../db-aws-rds-postgresql/infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import {
  RdsPostgresqlInstance,
  InstanceStatus,
} from '../db-aws-rds-postgresql/domain/entities/rds-postgresql-instance.entity';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const CRED_ID = 'cred-0000-0000-0000-000000000001';
const INSTANCE_ID = 'inst-2222-2222-2222-222222222222';

function makeEntity(
  overrides: Partial<RdsPostgresqlInstanceTypeOrmEntity> = {},
): RdsPostgresqlInstanceTypeOrmEntity {
  const now = new Date();
  const entity = new RdsPostgresqlInstanceTypeOrmEntity();
  Object.assign(entity, {
    id: INSTANCE_ID,
    organizationId: SEED_ORG_ID,
    workspaceId: null,
    credentialId: CRED_ID,
    dbInstanceIdentifier: 'pg-prod-1',
    dbInstanceArn: 'arn:aws:rds:us-east-1:123:db:pg-prod-1',
    engine: 'postgres',
    engineVersion: '16.2',
    dbInstanceClass: 'db.r6g.large',
    dbInstanceStatus: 'available',
    allocatedStorage: 100,
    storageType: 'gp3',
    storageEncrypted: true,
    multiAz: true,
    availabilityZone: 'us-east-1a',
    endpointAddress: 'pg-prod-1.example.com',
    endpointPort: 5432,
    dbParameterGroup: 'default.postgres16',
    backupRetentionPeriod: 7,
    preferredBackupWindow: '03:00-04:00',
    preferredMaintenanceWindow: 'sun:05:00-sun:06:00',
    autoMinorVersionUpgrade: true,
    deletionProtection: true,
    maxAllocatedStorage: 1000,
    storageThroughput: 3000,
    readReplicaSourceIdentifier: null,
    readReplicaIdentifiers: [],
    performanceInsightsEnabled: true,
    performanceInsightsRetentionDays: 7,
    enhancedMonitoringEnabled: false,
    enabledCloudwatchLogsExports: ['postgresql'],
    instanceCreateTime: now,
    pendingModifiedValues: null,
    vpcSecurityGroups: [{ vpcSecurityGroupId: 'sg-1', status: 'active' }],
    awsTags: [{ key: 'env', value: 'prod' }],
    lastSyncAt: now,
    lastSyncError: null,
    displayName: 'PG Prod Primary',
    tags: { env: 'prod' },
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    ...overrides,
  });
  return entity;
}

function makeQueryBuilderMock(result: RdsPostgresqlInstanceTypeOrmEntity[]) {
  const qb: Record<string, jest.Mock> = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(result),
  };
  return qb;
}

function makeMockRepo() {
  return {
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
}

describe('RdsPostgresqlInstanceTypeOrmEntity', () => {
  it('should instantiate and expose mapped columns', () => {
    const entity = makeEntity();
    expect(entity).toBeInstanceOf(RdsPostgresqlInstanceTypeOrmEntity);
    expect(entity.id).toBe(INSTANCE_ID);
    expect(entity.organizationId).toBe(SEED_ORG_ID);
    expect(entity.credentialId).toBe(CRED_ID);
    expect(entity.dbInstanceIdentifier).toBe('pg-prod-1');
    expect(entity.engine).toBe('postgres');
    expect(entity.dbInstanceStatus).toBe('available');
    expect(entity.readReplicaIdentifiers).toEqual([]);
    expect(entity.vpcSecurityGroups).toHaveLength(1);
  });

  it('should support replica and jsonb fields', () => {
    const entity = makeEntity({
      readReplicaSourceIdentifier: 'pg-primary',
      readReplicaIdentifiers: ['rep-1', 'rep-2'],
      pendingModifiedValues: { storage: 200 },
      awsTags: [{ key: 'k', value: 'v' }],
    });
    expect(entity.readReplicaSourceIdentifier).toBe('pg-primary');
    expect(entity.readReplicaIdentifiers).toEqual(['rep-1', 'rep-2']);
    expect(entity.pendingModifiedValues).toEqual({ storage: 200 });
  });
});

describe('RdsPostgresqlInstanceTypeOrmRepository', () => {
  let repository: RdsPostgresqlInstanceTypeOrmRepository;
  let mockRepo: ReturnType<typeof makeMockRepo>;

  beforeEach(() => {
    mockRepo = makeMockRepo();
    repository = new RdsPostgresqlInstanceTypeOrmRepository(mockRepo as any);
  });

  // --------------------------------------------------------------------------
  // findById
  // --------------------------------------------------------------------------

  describe('findById', () => {
    it('should return domain instance when found', async () => {
      const entity = makeEntity();
      mockRepo.findOne.mockResolvedValue(entity);

      const result = await repository.findById(INSTANCE_ID);

      expect(mockRepo.findOne).toHaveBeenCalledWith({ where: { id: INSTANCE_ID, deletedAt: expect.anything() } });
      expect(result).toBeInstanceOf(RdsPostgresqlInstance);
      expect(result!.id).toBe(INSTANCE_ID);
      expect(result!.dbInstanceIdentifier).toBe('pg-prod-1');
      expect(result!.engine).toBe('postgres');
    });

    it('should return null when not found', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      const result = await repository.findById('missing');
      expect(result).toBeNull();
    });

    it('should map unknown dbInstanceStatus to "unknown" in domain', async () => {
      const entity = makeEntity({ dbInstanceStatus: null as any });
      mockRepo.findOne.mockResolvedValue(entity);
      const result = await repository.findById(INSTANCE_ID);
      expect(result!.dbInstanceStatus).toBe('unknown');
    });
  });

  // --------------------------------------------------------------------------
  // findByOrgAndIdentifier
  // --------------------------------------------------------------------------

  describe('findByOrgAndIdentifier', () => {
    it('should find by organizationId and dbInstanceIdentifier', async () => {
      const entity = makeEntity({ dbInstanceIdentifier: 'pg-special' });
      mockRepo.findOne.mockResolvedValue(entity);

      const result = await repository.findByOrgAndIdentifier(SEED_ORG_ID, 'pg-special');

      expect(mockRepo.findOne).toHaveBeenCalledWith({
        where: { organizationId: SEED_ORG_ID, dbInstanceIdentifier: 'pg-special', deletedAt: expect.anything() },
      });
      expect(result!.dbInstanceIdentifier).toBe('pg-special');
    });

    it('should return null when not found', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      const result = await repository.findByOrgAndIdentifier(SEED_ORG_ID, 'missing');
      expect(result).toBeNull();
    });
  });

  // --------------------------------------------------------------------------
  // findByOrganization
  // --------------------------------------------------------------------------

  describe('findByOrganization', () => {
    it('should return instances ordered by createdAt DESC', async () => {
      const entities = [makeEntity({ id: 'a' }), makeEntity({ id: 'b' })];
      mockRepo.find.mockResolvedValue(entities);

      const result = await repository.findByOrganization(SEED_ORG_ID);

      expect(mockRepo.find).toHaveBeenCalledWith({
        where: { organizationId: SEED_ORG_ID, deletedAt: expect.anything() },
        order: { createdAt: 'DESC' },
      });
      expect(result).toHaveLength(2);
      expect(result[0]).toBeInstanceOf(RdsPostgresqlInstance);
    });

    it('should return empty array when none', async () => {
      mockRepo.find.mockResolvedValue([]);
      const result = await repository.findByOrganization(SEED_ORG_ID);
      expect(result).toEqual([]);
    });
  });

  // --------------------------------------------------------------------------
  // findByCredentialId
  // --------------------------------------------------------------------------

  describe('findByCredentialId', () => {
    it('should return instances for a credential ordered by dbInstanceIdentifier ASC', async () => {
      const entities = [makeEntity({ id: 'a' }), makeEntity({ id: 'b' })];
      mockRepo.find.mockResolvedValue(entities);

      const result = await repository.findByCredentialId(CRED_ID);

      expect(mockRepo.find).toHaveBeenCalledWith({
        where: { credentialId: CRED_ID, deletedAt: expect.anything() },
        order: { dbInstanceIdentifier: 'ASC' },
      });
      expect(result).toHaveLength(2);
    });
  });

  // --------------------------------------------------------------------------
  // findByStatus
  // --------------------------------------------------------------------------

  describe('findByStatus', () => {
    it('should filter by organizationId and status', async () => {
      const entities = [makeEntity({ id: 'a', dbInstanceStatus: 'available' })];
      mockRepo.find.mockResolvedValue(entities);

      const result = await repository.findByStatus(SEED_ORG_ID, 'available');

      expect(mockRepo.find).toHaveBeenCalledWith({
        where: { organizationId: SEED_ORG_ID, dbInstanceStatus: 'available', deletedAt: expect.anything() },
      });
      expect(result[0].dbInstanceStatus).toBe('available');
    });
  });

  // --------------------------------------------------------------------------
  // findReadReplicas
  // --------------------------------------------------------------------------

  describe('findReadReplicas', () => {
    it('should use query builder to find instances with non-empty readReplicaSourceIdentifier', async () => {
      const replicas = [makeEntity({ id: 'rep-1', readReplicaSourceIdentifier: 'pg-primary' })];
      const qb = makeQueryBuilderMock(replicas);
      mockRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await repository.findReadReplicas(SEED_ORG_ID);

      expect(mockRepo.createQueryBuilder).toHaveBeenCalledWith('inst');
      expect(qb.where).toHaveBeenCalledWith('inst.organization_id = :organizationId', { organizationId: SEED_ORG_ID });
      expect(qb.andWhere).toHaveBeenCalledWith('inst.deleted_at IS NULL');
      expect(qb.andWhere).toHaveBeenCalledWith('inst.read_replica_source_identifier IS NOT NULL');
      expect(qb.andWhere).toHaveBeenCalledWith("inst.read_replica_source_identifier != ''");
      expect(qb.getMany).toHaveBeenCalled();
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('rep-1');
    });

    it('should return empty array when no replicas', async () => {
      const qb = makeQueryBuilderMock([]);
      mockRepo.createQueryBuilder.mockReturnValue(qb);
      const result = await repository.findReadReplicas(SEED_ORG_ID);
      expect(result).toEqual([]);
    });
  });

  // --------------------------------------------------------------------------
  // findMultiAzInstances
  // --------------------------------------------------------------------------

  describe('findMultiAzInstances', () => {
    it('should return multi-AZ instances', async () => {
      const entities = [makeEntity({ id: 'm1', multiAz: true })];
      mockRepo.find.mockResolvedValue(entities);

      const result = await repository.findMultiAzInstances(SEED_ORG_ID);

      expect(mockRepo.find).toHaveBeenCalledWith({
        where: { organizationId: SEED_ORG_ID, multiAz: true, deletedAt: expect.anything() },
      });
      expect(result).toHaveLength(1);
    });
  });

  // --------------------------------------------------------------------------
  // findWithPerformanceInsights
  // --------------------------------------------------------------------------

  describe('findWithPerformanceInsights', () => {
    it('should return instances with PI enabled', async () => {
      const entities = [makeEntity({ id: 'pi1', performanceInsightsEnabled: true })];
      mockRepo.find.mockResolvedValue(entities);

      const result = await repository.findWithPerformanceInsights(SEED_ORG_ID);

      expect(mockRepo.find).toHaveBeenCalledWith({
        where: { organizationId: SEED_ORG_ID, performanceInsightsEnabled: true, deletedAt: expect.anything() },
      });
      expect(result).toHaveLength(1);
    });
  });

  // --------------------------------------------------------------------------
  // findWithEnhancedMonitoring
  // --------------------------------------------------------------------------

  describe('findWithEnhancedMonitoring', () => {
    it('should return instances with enhanced monitoring enabled', async () => {
      const entities = [makeEntity({ id: 'em1', enhancedMonitoringEnabled: true })];
      mockRepo.find.mockResolvedValue(entities);

      const result = await repository.findWithEnhancedMonitoring(SEED_ORG_ID);

      expect(mockRepo.find).toHaveBeenCalledWith({
        where: { organizationId: SEED_ORG_ID, enhancedMonitoringEnabled: true, deletedAt: expect.anything() },
      });
      expect(result).toHaveLength(1);
    });
  });

  // --------------------------------------------------------------------------
  // findStale
  // --------------------------------------------------------------------------

  describe('findStale', () => {
    it('should merge stale and never-synced instances, deduplicating by id', async () => {
      const stale = makeEntity({ id: 's1', lastSyncAt: new Date(Date.now() - 10 * 60 * 1000) });
      const neverSynced = makeEntity({ id: 'n1', lastSyncAt: null });
      const duplicate = makeEntity({ id: 's1', lastSyncAt: new Date(Date.now() - 11 * 60 * 1000) });

      mockRepo.find
        .mockResolvedValueOnce([stale])
        .mockResolvedValueOnce([neverSynced, duplicate]);

      const result = await repository.findStale(SEED_ORG_ID, 5 * 60 * 1000);

      expect(mockRepo.find).toHaveBeenCalledTimes(2);
      const ids = result.map((i) => i.id).sort();
      expect(ids).toEqual(['n1', 's1']);
    });

    it('should use default 5-minute stale window when not provided', async () => {
      mockRepo.find.mockResolvedValue([]);

      await repository.findStale(SEED_ORG_ID);

      expect(mockRepo.find).toHaveBeenCalledTimes(2);
      // First call queries stale instances with lastSyncAt LessThan cutoff
      const firstCallWhere = mockRepo.find.mock.calls[0][0].where;
      expect(firstCallWhere.lastSyncAt).toBeDefined();
    });

    it('should return empty array when no stale or never-synced instances', async () => {
      mockRepo.find.mockResolvedValue([]);
      const result = await repository.findStale(SEED_ORG_ID);
      expect(result).toEqual([]);
    });
  });

  // --------------------------------------------------------------------------
  // findAllActive
  // --------------------------------------------------------------------------

  describe('findAllActive', () => {
    it('should return all non-deleted instances across organizations', async () => {
      const entities = [makeEntity({ id: 'a' }), makeEntity({ id: 'b' })];
      mockRepo.find.mockResolvedValue(entities);

      const result = await repository.findAllActive();

      expect(mockRepo.find).toHaveBeenCalledWith({
        where: { deletedAt: expect.anything() },
        order: { createdAt: 'DESC' },
      });
      expect(result).toHaveLength(2);
    });
  });

  // --------------------------------------------------------------------------
  // save
  // --------------------------------------------------------------------------

  describe('save', () => {
    it('should round-trip a single instance through entity mapping', async () => {
      const domain = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        workspaceId: 'ws-2',
        credentialId: CRED_ID,
        dbInstanceIdentifier: 'pg-new',
        dbInstanceArn: 'arn:aws:rds:us-east-1:123:db:pg-new',
        engine: 'postgres',
        engineVersion: '16.2',
        multiAz: false,
        storageEncrypted: true,
      });

      mockRepo.save.mockImplementation(async (e: RdsPostgresqlInstanceTypeOrmEntity) => e);

      const result = await repository.save(domain);

      const savedEntity = mockRepo.save.mock.calls[0][0] as RdsPostgresqlInstanceTypeOrmEntity;
      expect(savedEntity.id).toBe(domain.id);
      expect(savedEntity.organizationId).toBe(SEED_ORG_ID);
      expect(savedEntity.dbInstanceIdentifier).toBe('pg-new');
      expect(savedEntity.workspaceId).toBe('ws-2');
      expect(savedEntity.engine).toBe('postgres');

      expect(result).toBeInstanceOf(RdsPostgresqlInstance);
      expect(result.id).toBe(domain.id);
      expect(result.dbInstanceIdentifier).toBe('pg-new');
    });

    it('should map undefined optional domain fields to null in entity', async () => {
      const domain = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: CRED_ID,
        dbInstanceIdentifier: 'minimal',
        dbInstanceArn: 'arn:min',
        engine: 'postgres',
      });

      mockRepo.save.mockImplementation(async (e: RdsPostgresqlInstanceTypeOrmEntity) => e);

      await repository.save(domain);

      const savedEntity = mockRepo.save.mock.calls[0][0] as RdsPostgresqlInstanceTypeOrmEntity;
      expect(savedEntity.workspaceId).toBeNull();
      expect(savedEntity.engineVersion).toBeNull();
      expect(savedEntity.dbInstanceClass).toBeNull();
      expect(savedEntity.allocatedStorage).toBeNull();
      expect(savedEntity.endpointAddress).toBeNull();
      expect(savedEntity.endpointPort).toBeNull();
      expect(savedEntity.lastSyncAt).toBeNull();
      expect(savedEntity.lastSyncError).toBeNull();
      expect(savedEntity.deletedAt).toBeNull();
    });
  });

  // --------------------------------------------------------------------------
  // saveBatch
  // --------------------------------------------------------------------------

  describe('saveBatch', () => {
    it('should save multiple instances as a batch', async () => {
      const d1 = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: CRED_ID,
        dbInstanceIdentifier: 'batch-1',
        dbInstanceArn: 'arn:b1',
        engine: 'postgres',
      });
      const d2 = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: CRED_ID,
        dbInstanceIdentifier: 'batch-2',
        dbInstanceArn: 'arn:b2',
        engine: 'postgres',
      });

      mockRepo.save.mockResolvedValue([d1, d2]);

      await repository.saveBatch([d1, d2]);

      expect(mockRepo.save).toHaveBeenCalledTimes(1);
      const batchArg = mockRepo.save.mock.calls[0][0] as RdsPostgresqlInstanceTypeOrmEntity[];
      expect(batchArg).toHaveLength(2);
      expect(batchArg[0].dbInstanceIdentifier).toBe('batch-1');
      expect(batchArg[1].dbInstanceIdentifier).toBe('batch-2');
    });

    it('should handle empty batch', async () => {
      mockRepo.save.mockResolvedValue([]);
      await repository.saveBatch([]);
      expect(mockRepo.save).toHaveBeenCalledWith([]);
    });
  });

  // --------------------------------------------------------------------------
  // delete
  // --------------------------------------------------------------------------

  describe('delete', () => {
    it('should hard-delete by id', async () => {
      mockRepo.delete.mockResolvedValue(undefined);
      await repository.delete(INSTANCE_ID);
      expect(mockRepo.delete).toHaveBeenCalledWith(INSTANCE_ID);
    });
  });

  // --------------------------------------------------------------------------
  // countByOrganization
  // --------------------------------------------------------------------------

  describe('countByOrganization', () => {
    it('should return count of non-deleted instances', async () => {
      mockRepo.count.mockResolvedValue(3);
      const result = await repository.countByOrganization(SEED_ORG_ID);
      expect(result).toBe(3);
    });
  });

  // --------------------------------------------------------------------------
  // countByStatus
  // --------------------------------------------------------------------------

  describe('countByStatus', () => {
    it('should return count filtered by status', async () => {
      mockRepo.count.mockResolvedValue(2);
      const result = await repository.countByStatus(SEED_ORG_ID, 'available');
      expect(mockRepo.count).toHaveBeenCalledWith({
        where: { organizationId: SEED_ORG_ID, dbInstanceStatus: 'available', deletedAt: expect.anything() },
      });
      expect(result).toBe(2);
    });

    it('should support other statuses', async () => {
      mockRepo.count.mockResolvedValue(1);
      const status: InstanceStatus = 'stopped';
      await repository.countByStatus(SEED_ORG_ID, status);
      expect(mockRepo.count).toHaveBeenCalledWith({
        where: { organizationId: SEED_ORG_ID, dbInstanceStatus: 'stopped', deletedAt: expect.anything() },
      });
    });
  });

  // --------------------------------------------------------------------------
  // toDomain mapping of complex fields
  // --------------------------------------------------------------------------

  describe('toDomain complex field mapping', () => {
    it('should preserve jsonb and array fields through mapping', async () => {
      const entity = makeEntity({
        readReplicaIdentifiers: ['rep-a', 'rep-b'],
        enabledCloudwatchLogsExports: ['postgresql', 'upgrade'],
        vpcSecurityGroups: [
          { vpcSecurityGroupId: 'sg-1', status: 'active' },
          { vpcSecurityGroupId: 'sg-2', status: 'active' },
        ],
        awsTags: [{ key: 'env', value: 'prod' }, { key: 'team', value: 'infra' }],
        pendingModifiedValues: { allocatedStorage: 200 },
        tags: { tier: 'critical' },
      });
      mockRepo.findOne.mockResolvedValue(entity);

      const result = await repository.findById(INSTANCE_ID);

      expect(result!.readReplicaIdentifiers).toEqual(['rep-a', 'rep-b']);
      expect(result!.enabledCloudwatchLogsExports).toEqual(['postgresql', 'upgrade']);
      expect(result!.vpcSecurityGroups).toHaveLength(2);
      expect(result!.awsTags).toHaveLength(2);
      expect(result!.pendingModifiedValues).toEqual({ allocatedStorage: 200 });
      expect(result!.tags).toEqual({ tier: 'critical' });
    });

    it('should map nullable entity fields to undefined in domain', async () => {
      const entity = makeEntity({
        engineVersion: null,
        dbInstanceClass: null,
        allocatedStorage: null,
        storageType: null,
        availabilityZone: null,
        endpointAddress: null,
        endpointPort: null,
        dbParameterGroup: null,
        preferredBackupWindow: null,
        preferredMaintenanceWindow: null,
        maxAllocatedStorage: null,
        storageThroughput: null,
        readReplicaSourceIdentifier: null,
        performanceInsightsRetentionDays: null,
        instanceCreateTime: null,
        pendingModifiedValues: null,
        displayName: null,
        lastSyncAt: null,
        lastSyncError: null,
        deletedAt: null,
        workspaceId: null,
      });
      mockRepo.findOne.mockResolvedValue(entity);

      const result = await repository.findById(INSTANCE_ID);

      expect(result!.engineVersion).toBeUndefined();
      expect(result!.dbInstanceClass).toBeUndefined();
      expect(result!.allocatedStorage).toBeUndefined();
      expect(result!.endpointAddress).toBeUndefined();
      expect(result!.displayName).toBeUndefined();
      expect(result!.lastSyncAt).toBeUndefined();
      expect(result!.lastSyncError).toBeUndefined();
      expect(result!.deletedAt).toBeUndefined();
      expect(result!.workspaceId).toBeUndefined();
    });
  });
});
