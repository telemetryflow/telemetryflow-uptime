/**
 * Aurora TypeORM Repositories — Unit Tests
 *
 * Covers the three TypeORM repositories used by db-aws-rds-aurora:
 *  - TypeormAuroraClusterRepository
 *  - TypeormAuroraInstanceRepository
 *  - TypeormGlobalDatabaseRepository
 *
 * All methods including find/save/delete/count paths and error propagation.
 * TypeORM Repository is mocked so no DB is required.
 */
import { TypeormAuroraClusterRepository } from '../db-aws-rds-aurora/infrastructure/persistence/repositories/typeorm-aurora-cluster.repository';
import { TypeormAuroraInstanceRepository } from '../db-aws-rds-aurora/infrastructure/persistence/repositories/typeorm-aurora-instance.repository';
import { TypeormGlobalDatabaseRepository } from '../db-aws-rds-aurora/infrastructure/persistence/repositories/typeorm-global-database.repository';
import { AuroraClusterTopologyEntity } from '../db-aws-rds-aurora/infrastructure/persistence/entities/AuroraClusterTopology.entity';
import { AuroraInstanceStatusEntity } from '../db-aws-rds-aurora/infrastructure/persistence/entities/AuroraInstanceStatus.entity';
import { GlobalDatabaseStatusEntity } from '../db-aws-rds-aurora/infrastructure/persistence/entities/GlobalDatabaseStatus.entity';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const CLUSTER_ID = 'cl-001';
const INSTANCE_ID = 'in-001';
const GLOBAL_ID = 'gd-001';

// ---------------------------------------------------------------------------
// Sample factories
// ---------------------------------------------------------------------------

const sampleCluster = (overrides: Partial<AuroraClusterTopologyEntity> = {}): AuroraClusterTopologyEntity =>
  ({
    id: CLUSTER_ID,
    organizationId: ORG_ID,
    dbConnectionId: 'conn-1',
    clusterArn: 'arn:aws:rds:us-east-1:123:cluster:prod',
    clusterIdentifier: 'aurora-prod-1',
    engineType: 'aurora-mysql',
    clusterStatus: 'available',
    writerInstanceId: 'writer-1',
    readerInstanceIds: ['reader-1'],
    availabilityZones: ['us-east-1a', 'us-east-1b'],
    isServerlessV2: false,
    isGlobalDatabase: false,
    deletionProtection: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  }) as AuroraClusterTopologyEntity;

const sampleInstance = (overrides: Partial<AuroraInstanceStatusEntity> = {}): AuroraInstanceStatusEntity =>
  ({
    id: INSTANCE_ID,
    organizationId: ORG_ID,
    clusterTopologyId: CLUSTER_ID,
    instanceIdentifier: 'writer-1',
    role: 'writer',
    status: 'available',
    isServerlessV2: false,
    promotionTier: 1,
    autoMinorVersionUpgrade: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  }) as AuroraInstanceStatusEntity;

const sampleGlobal = (overrides: Partial<GlobalDatabaseStatusEntity> = {}): GlobalDatabaseStatusEntity =>
  ({
    id: GLOBAL_ID,
    organizationId: ORG_ID,
    globalClusterArn: 'arn:aws:rds::global:gd-1',
    globalClusterIdentifier: 'global-1',
    primaryClusterId: CLUSTER_ID,
    primaryRegion: 'us-east-1',
    secondaryClusters: [],
    secondaryRegions: [],
    replicationStatus: 'healthy',
    storageEncrypted: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  }) as GlobalDatabaseStatusEntity;

// ---------------------------------------------------------------------------
// TypeormAuroraClusterRepository
// ---------------------------------------------------------------------------

describe('TypeormAuroraClusterRepository', () => {
  let service: TypeormAuroraClusterRepository;
  let repo: any;

  beforeEach(() => {
    repo = {
      findOne: jest.fn(),
      find: jest.fn(),
      save: jest.fn((e: any) => Promise.resolve({ ...e })),
      delete: jest.fn().mockResolvedValue(undefined),
      count: jest.fn().mockResolvedValue(0),
    };
    service = new TypeormAuroraClusterRepository(repo);
  });

  describe('findById', () => {
    it('queries with deletedAt IsNull filter', async () => {
      const entity = sampleCluster();
      repo.findOne.mockResolvedValue(entity);

      const result = await service.findById(CLUSTER_ID);

      expect(repo.findOne).toHaveBeenCalledWith({ where: { id: CLUSTER_ID, deletedAt: expect.anything() } });
      expect(result).toEqual(entity);
    });

    it('returns null when missing', async () => {
      repo.findOne.mockResolvedValue(null);
      const result = await service.findById('missing');
      expect(result).toBeNull();
    });
  });

  describe('findByOrgAndIdentifier', () => {
    it('queries by organizationId, clusterIdentifier, and deletedAt', async () => {
      const entity = sampleCluster();
      repo.findOne.mockResolvedValue(entity);

      const result = await service.findByOrgAndIdentifier(ORG_ID, 'aurora-prod-1');

      expect(repo.findOne).toHaveBeenCalledWith({
        where: {
          organizationId: ORG_ID,
          clusterIdentifier: 'aurora-prod-1',
          deletedAt: expect.anything(),
        },
      });
      expect(result).toEqual(entity);
    });
  });

  describe('findByOrganization', () => {
    it('returns clusters ordered by createdAt DESC', async () => {
      const items = [sampleCluster()];
      repo.find.mockResolvedValue(items);

      const result = await service.findByOrganization(ORG_ID);

      expect(repo.find).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID, deletedAt: expect.anything() },
        order: { createdAt: 'DESC' },
      });
      expect(result).toEqual(items);
    });
  });

  describe('save', () => {
    it('persists the entity through repo.save', async () => {
      const entity = sampleCluster();
      const result = await service.save(entity);

      expect(repo.save).toHaveBeenCalledWith(entity);
      expect(result).toEqual(entity);
    });

    it('accepts partial entity shape', async () => {
      const partial = { organizationId: ORG_ID, clusterIdentifier: 'new-cluster' };
      const result = await service.save(partial as any);

      expect(repo.save).toHaveBeenCalledWith(partial);
      expect(result.clusterIdentifier).toBe('new-cluster');
    });
  });

  describe('delete', () => {
    it('delegates to repo.delete', async () => {
      await service.delete(CLUSTER_ID);
      expect(repo.delete).toHaveBeenCalledWith(CLUSTER_ID);
    });
  });

  describe('countByOrganization', () => {
    it('counts clusters within organization with deletedAt filter', async () => {
      repo.count.mockResolvedValue(5);
      const result = await service.countByOrganization(ORG_ID);
      expect(repo.count).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID, deletedAt: expect.anything() },
      });
      expect(result).toBe(5);
    });
  });

  describe('countByStatus', () => {
    it('counts clusters matching status within organization', async () => {
      repo.count.mockResolvedValue(3);
      const result = await service.countByStatus(ORG_ID, 'available');

      expect(repo.count).toHaveBeenCalledWith({
        where: {
          organizationId: ORG_ID,
          clusterStatus: 'available',
          deletedAt: expect.anything(),
        },
      });
      expect(result).toBe(3);
    });
  });

  describe('error paths', () => {
    it('propagates findOne errors', async () => {
      repo.findOne.mockRejectedValue(new Error('conn lost'));
      await expect(service.findById(CLUSTER_ID)).rejects.toThrow('conn lost');
    });

    it('propagates save errors', async () => {
      repo.save.mockRejectedValue(new Error('unique violation'));
      await expect(service.save({} as any)).rejects.toThrow('unique violation');
    });

    it('propagates delete errors', async () => {
      repo.delete.mockRejectedValue(new Error('locked'));
      await expect(service.delete(CLUSTER_ID)).rejects.toThrow('locked');
    });

    it('propagates count errors', async () => {
      repo.count.mockRejectedValue(new Error('timeout'));
      await expect(service.countByOrganization(ORG_ID)).rejects.toThrow('timeout');
    });
  });
});

// ---------------------------------------------------------------------------
// TypeormAuroraInstanceRepository
// ---------------------------------------------------------------------------

describe('TypeormAuroraInstanceRepository', () => {
  let service: TypeormAuroraInstanceRepository;
  let repo: any;

  beforeEach(() => {
    repo = {
      findOne: jest.fn(),
      find: jest.fn(),
      save: jest.fn((e: any) => Promise.resolve(Array.isArray(e) ? e : { ...e })),
      delete: jest.fn().mockResolvedValue(undefined),
      count: jest.fn().mockResolvedValue(0),
    };
    service = new TypeormAuroraInstanceRepository(repo);
  });

  describe('findById', () => {
    it('queries by id with deletedAt filter', async () => {
      const entity = sampleInstance();
      repo.findOne.mockResolvedValue(entity);

      const result = await service.findById(INSTANCE_ID);

      expect(repo.findOne).toHaveBeenCalledWith({ where: { id: INSTANCE_ID, deletedAt: expect.anything() } });
      expect(result).toEqual(entity);
    });
  });

  describe('findByClusterTopologyId', () => {
    it('returns instances ordered by role then createdAt', async () => {
      const items = [sampleInstance({ role: 'writer' }), sampleInstance({ id: 'in-2', role: 'reader' })];
      repo.find.mockResolvedValue(items);

      const result = await service.findByClusterTopologyId(CLUSTER_ID);

      expect(repo.find).toHaveBeenCalledWith({
        where: { clusterTopologyId: CLUSTER_ID, deletedAt: expect.anything() },
        order: { role: 'ASC', createdAt: 'ASC' },
      });
      expect(result).toHaveLength(2);
    });
  });

  describe('findByOrgAndIdentifier', () => {
    it('queries by organizationId + instanceIdentifier', async () => {
      const entity = sampleInstance();
      repo.findOne.mockResolvedValue(entity);

      const result = await service.findByOrgAndIdentifier(ORG_ID, 'writer-1');

      expect(repo.findOne).toHaveBeenCalledWith({
        where: {
          organizationId: ORG_ID,
          instanceIdentifier: 'writer-1',
          deletedAt: expect.anything(),
        },
      });
      expect(result).toEqual(entity);
    });
  });

  describe('findByOrganization', () => {
    it('returns instances ordered by createdAt DESC', async () => {
      const items = [sampleInstance()];
      repo.find.mockResolvedValue(items);

      await service.findByOrganization(ORG_ID);

      expect(repo.find).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID, deletedAt: expect.anything() },
        order: { createdAt: 'DESC' },
      });
    });
  });

  describe('findWritersByOrganization', () => {
    it('filters by role=writer', async () => {
      const items = [sampleInstance({ role: 'writer' })];
      repo.find.mockResolvedValue(items);

      const result = await service.findWritersByOrganization(ORG_ID);

      expect(repo.find).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID, role: 'writer', deletedAt: expect.anything() },
      });
      expect(result).toHaveLength(1);
    });
  });

  describe('findReadersByCluster', () => {
    it('filters by role=reader scoped to cluster', async () => {
      const items = [sampleInstance({ id: 'in-2', role: 'reader' })];
      repo.find.mockResolvedValue(items);

      const result = await service.findReadersByCluster(CLUSTER_ID);

      expect(repo.find).toHaveBeenCalledWith({
        where: { clusterTopologyId: CLUSTER_ID, role: 'reader', deletedAt: expect.anything() },
      });
      expect(result).toHaveLength(1);
    });
  });

  describe('save', () => {
    it('persists single entity', async () => {
      const entity = sampleInstance();
      await service.save(entity);
      expect(repo.save).toHaveBeenCalledWith(entity);
    });
  });

  describe('saveMany', () => {
    it('persists an array of entities', async () => {
      const entities = [sampleInstance(), sampleInstance({ id: 'in-2' })];
      repo.save.mockResolvedValue(entities);

      const result = await service.saveMany(entities);

      expect(repo.save).toHaveBeenCalledWith(entities);
      expect(result).toHaveLength(2);
    });
  });

  describe('delete', () => {
    it('deletes by id', async () => {
      await service.delete(INSTANCE_ID);
      expect(repo.delete).toHaveBeenCalledWith(INSTANCE_ID);
    });
  });

  describe('deleteByCluster', () => {
    it('deletes all instances of a cluster', async () => {
      await service.deleteByCluster(CLUSTER_ID);
      expect(repo.delete).toHaveBeenCalledWith({ clusterTopologyId: CLUSTER_ID });
    });
  });

  describe('countByCluster', () => {
    it('counts non-deleted instances within a cluster', async () => {
      repo.count.mockResolvedValue(4);
      const result = await service.countByCluster(CLUSTER_ID);

      expect(repo.count).toHaveBeenCalledWith({
        where: { clusterTopologyId: CLUSTER_ID, deletedAt: expect.anything() },
      });
      expect(result).toBe(4);
    });
  });

  describe('error paths', () => {
    it('propagates findOne errors', async () => {
      repo.findOne.mockRejectedValue(new Error('conn lost'));
      await expect(service.findById(INSTANCE_ID)).rejects.toThrow('conn lost');
    });

    it('propagates save errors', async () => {
      repo.save.mockRejectedValue(new Error('fk violation'));
      await expect(service.save({} as any)).rejects.toThrow('fk violation');
    });

    it('propagates deleteByCluster errors', async () => {
      repo.delete.mockRejectedValue(new Error('deadlock'));
      await expect(service.deleteByCluster(CLUSTER_ID)).rejects.toThrow('deadlock');
    });
  });
});

// ---------------------------------------------------------------------------
// TypeormGlobalDatabaseRepository
// ---------------------------------------------------------------------------

describe('TypeormGlobalDatabaseRepository', () => {
  let service: TypeormGlobalDatabaseRepository;
  let repo: any;

  beforeEach(() => {
    repo = {
      findOne: jest.fn(),
      find: jest.fn(),
      save: jest.fn((e: any) => Promise.resolve({ ...e })),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    service = new TypeormGlobalDatabaseRepository(repo);
  });

  describe('findById', () => {
    it('queries by id with deletedAt filter', async () => {
      const entity = sampleGlobal();
      repo.findOne.mockResolvedValue(entity);

      const result = await service.findById(GLOBAL_ID);

      expect(repo.findOne).toHaveBeenCalledWith({ where: { id: GLOBAL_ID, deletedAt: expect.anything() } });
      expect(result).toEqual(entity);
    });

    it('returns null when missing', async () => {
      repo.findOne.mockResolvedValue(null);
      expect(await service.findById('missing')).toBeNull();
    });
  });

  describe('findByOrgAndIdentifier', () => {
    it('queries by organizationId + globalClusterIdentifier', async () => {
      const entity = sampleGlobal();
      repo.findOne.mockResolvedValue(entity);

      const result = await service.findByOrgAndIdentifier(ORG_ID, 'global-1');

      expect(repo.findOne).toHaveBeenCalledWith({
        where: {
          organizationId: ORG_ID,
          globalClusterIdentifier: 'global-1',
          deletedAt: expect.anything(),
        },
      });
      expect(result).toEqual(entity);
    });
  });

  describe('findByOrganization', () => {
    it('returns global DBs ordered by createdAt DESC', async () => {
      const items = [sampleGlobal()];
      repo.find.mockResolvedValue(items);

      const result = await service.findByOrganization(ORG_ID);

      expect(repo.find).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID, deletedAt: expect.anything() },
        order: { createdAt: 'DESC' },
      });
      expect(result).toHaveLength(1);
    });
  });

  describe('findByPrimaryCluster', () => {
    it('queries by primaryClusterId with deletedAt filter', async () => {
      const entity = sampleGlobal();
      repo.findOne.mockResolvedValue(entity);

      const result = await service.findByPrimaryCluster(CLUSTER_ID);

      expect(repo.findOne).toHaveBeenCalledWith({
        where: { primaryClusterId: CLUSTER_ID, deletedAt: expect.anything() },
      });
      expect(result).toEqual(entity);
    });
  });

  describe('save', () => {
    it('persists entity and returns it', async () => {
      const entity = sampleGlobal();
      const result = await service.save(entity);
      expect(repo.save).toHaveBeenCalledWith(entity);
      expect(result).toEqual(entity);
    });

    it('accepts partial shape', async () => {
      const partial = { organizationId: ORG_ID, globalClusterIdentifier: 'new-global' } as any;
      const result = await service.save(partial);
      expect(result.globalClusterIdentifier).toBe('new-global');
    });
  });

  describe('delete', () => {
    it('delegates to repo.delete', async () => {
      await service.delete(GLOBAL_ID);
      expect(repo.delete).toHaveBeenCalledWith(GLOBAL_ID);
    });
  });

  describe('error paths', () => {
    it('propagates findOne errors', async () => {
      repo.findOne.mockRejectedValue(new Error('conn lost'));
      await expect(service.findById(GLOBAL_ID)).rejects.toThrow('conn lost');
    });

    it('propagates save errors', async () => {
      repo.save.mockRejectedValue(new Error('unique violation'));
      await expect(service.save({} as any)).rejects.toThrow('unique violation');
    });

    it('propagates delete errors', async () => {
      repo.delete.mockRejectedValue(new Error('locked'));
      await expect(service.delete(GLOBAL_ID)).rejects.toThrow('locked');
    });
  });
});
