/**
 * MongoDB Atlas TypeORM Repositories — Unit Tests
 *
 * Covers the three TypeORM repositories used by db-mongodb-atlas:
 *  - TypeormAtlasConnectionRepository
 *  - TypeormAtlasClusterRepository
 *  - TypeormAtlasCollectionScheduleRepository
 *
 * All CRUD methods + schedule lifecycle (activate/deactivate/updateLastRun/
 * findDueSchedules) + soft/hard delete paths + error propagation.
 * TypeORM Repository is mocked so no DB is required.
 */
import { TypeormAtlasConnectionRepository } from '../db-mongodb-atlas/infrastructure/persistence/repositories/TypeormAtlasConnectionRepository';
import { TypeormAtlasClusterRepository } from '../db-mongodb-atlas/infrastructure/persistence/repositories/TypeormAtlasClusterRepository';
import { TypeormAtlasCollectionScheduleRepository } from '../db-mongodb-atlas/infrastructure/persistence/repositories/TypeormAtlasCollectionScheduleRepository';
import { AtlasConnectionEntity } from '../db-mongodb-atlas/domain/entities/atlas-connection.entity';
import { AtlasClusterEntity } from '../db-mongodb-atlas/domain/entities/atlas-cluster.entity';
import { AtlasCollectionScheduleEntity } from '../db-mongodb-atlas/domain/entities/atlas-collection-schedule.entity';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const WS_ID = 'w0000000-0000-0000-0000-000000000002';
const CONN_ID = 'c0000000-0000-0000-0000-000000000003';

// ---------------------------------------------------------------------------
// Sample factories — plain object entity stubs
// ---------------------------------------------------------------------------

const sampleConnection = (overrides: Partial<AtlasConnectionEntity> = {}): AtlasConnectionEntity =>
  ({
    id: CONN_ID,
    organizationId: ORG_ID,
    workspaceId: WS_ID,
    name: 'prod-atlas',
    atlasGroupId: 'grp-1',
    publicKey: 'PK',
    encryptedPrivateKey: 'enc',
    encryptionIv: 'iv',
    encryptionAuthTag: 'tag',
    status: 'active',
    collectionInterval: 60,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }) as AtlasConnectionEntity;

const sampleCluster = (overrides: Partial<AtlasClusterEntity> = {}): AtlasClusterEntity =>
  ({
    id: 'cl-1',
    organizationId: ORG_ID,
    connectionId: CONN_ID,
    clusterName: 'prod-cluster-0',
    mongoUri: 'mongodb+srv://...',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }) as AtlasClusterEntity;

const sampleSchedule = (overrides: Partial<AtlasCollectionScheduleEntity> = {}): AtlasCollectionScheduleEntity =>
  ({
    id: 'sch-1',
    connectionId: CONN_ID,
    isActive: true,
    nextRunAt: new Date('2026-01-01T00:00:00.000Z'),
    lastRunAt: null,
    lastError: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }) as AtlasCollectionScheduleEntity;

// ---------------------------------------------------------------------------
// TypeormAtlasConnectionRepository
// ---------------------------------------------------------------------------

describe('TypeormAtlasConnectionRepository', () => {
  let service: TypeormAtlasConnectionRepository;
  let repo: any;

  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      findAndCount: jest.fn().mockResolvedValue([[], 0]),
      save: jest.fn((e: any) => Promise.resolve({ ...e })),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    service = new TypeormAtlasConnectionRepository(repo);
  });

  describe('findByWorkspace', () => {
    it('returns connections scoped to orgId + workspaceId ordered by createdAt DESC', async () => {
      const items = [sampleConnection()];
      repo.find.mockResolvedValue(items);

      const result = await service.findByWorkspace(ORG_ID, WS_ID);

      expect(repo.find).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID, workspaceId: WS_ID },
        order: { createdAt: 'DESC' },
      });
      expect(result).toEqual(items);
    });
  });

  describe('findById', () => {
    it('queries by id + organizationId', async () => {
      const entity = sampleConnection();
      repo.findOne.mockResolvedValue(entity);

      const result = await service.findById(CONN_ID, ORG_ID);

      expect(repo.findOne).toHaveBeenCalledWith({ where: { id: CONN_ID, organizationId: ORG_ID } });
      expect(result).toEqual(entity);
    });

    it('returns null when missing', async () => {
      expect(await service.findById('missing', ORG_ID)).toBeNull();
    });
  });

  describe('findActive', () => {
    it('filters by status=active', async () => {
      const items = [sampleConnection()];
      repo.find.mockResolvedValue(items);

      const result = await service.findActive();

      expect(repo.find).toHaveBeenCalledWith({ where: { status: 'active' } });
      expect(result).toEqual(items);
    });
  });

  describe('findByOrgId', () => {
    it('returns items + total via findAndCount ordered by createdAt DESC', async () => {
      const items = [sampleConnection()];
      repo.findAndCount.mockResolvedValue([items, 1]);

      const result = await service.findByOrgId(ORG_ID);

      expect(repo.findAndCount).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID },
        order: { createdAt: 'DESC' },
      });
      expect(result.total).toBe(1);
      expect(result.items).toEqual(items);
    });
  });

  describe('findPaginated', () => {
    it('applies skip and take from page/limit', async () => {
      repo.findAndCount.mockResolvedValue([[], 0]);
      await service.findPaginated(ORG_ID, 3, 10);

      expect(repo.findAndCount).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID },
        skip: 20,
        take: 10,
        order: { createdAt: 'DESC' },
      });
    });

    it('defaults page=1 limit=20', async () => {
      repo.findAndCount.mockResolvedValue([[], 0]);
      await service.findPaginated(ORG_ID);

      expect(repo.findAndCount).toHaveBeenCalledWith(expect.objectContaining({ skip: 0, take: 20 }));
    });
  });

  describe('save', () => {
    it('persists entity through repo.save', async () => {
      const entity = sampleConnection();
      const result = await service.save(entity);
      expect(repo.save).toHaveBeenCalledWith(entity);
      expect(result).toEqual(entity);
    });
  });

  describe('update', () => {
    it('invokes update then re-fetches entity', async () => {
      const updated = sampleConnection({ status: 'inactive' });
      repo.findOne.mockResolvedValue(updated);

      const result = await service.update(CONN_ID, ORG_ID, { status: 'inactive' });

      expect(repo.update).toHaveBeenCalledWith({ id: CONN_ID, organizationId: ORG_ID }, { status: 'inactive' });
      expect(repo.findOne).toHaveBeenCalledWith({ where: { id: CONN_ID, organizationId: ORG_ID } });
      expect(result.status).toBe('inactive');
    });
  });

  describe('softDelete', () => {
    it('performs hard delete to free unique constraint', async () => {
      await service.softDelete(CONN_ID, ORG_ID);
      expect(repo.delete).toHaveBeenCalledWith({ id: CONN_ID, organizationId: ORG_ID });
    });
  });

  describe('error paths', () => {
    it('propagates find errors', async () => {
      repo.find.mockRejectedValue(new Error('conn lost'));
      await expect(service.findByWorkspace(ORG_ID, WS_ID)).rejects.toThrow('conn lost');
    });

    it('propagates save errors', async () => {
      repo.save.mockRejectedValue(new Error('unique violation'));
      await expect(service.save({} as any)).rejects.toThrow('unique violation');
    });

    it('propagates update errors', async () => {
      repo.update.mockRejectedValue(new Error('concurrent mod'));
      await expect(service.update(CONN_ID, ORG_ID, {})).rejects.toThrow('concurrent mod');
    });

    it('propagates delete errors', async () => {
      repo.delete.mockRejectedValue(new Error('locked'));
      await expect(service.softDelete(CONN_ID, ORG_ID)).rejects.toThrow('locked');
    });
  });
});

// ---------------------------------------------------------------------------
// TypeormAtlasClusterRepository
// ---------------------------------------------------------------------------

describe('TypeormAtlasClusterRepository', () => {
  let service: TypeormAtlasClusterRepository;
  let repo: any;

  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      save: jest.fn((e: any) => Promise.resolve(Array.isArray(e) ? e : { ...e })),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    service = new TypeormAtlasClusterRepository(repo);
  });

  describe('findByConnection', () => {
    it('returns clusters ordered by clusterName ASC', async () => {
      const items = [sampleCluster()];
      repo.find.mockResolvedValue(items);

      const result = await service.findByConnection(CONN_ID, ORG_ID);

      expect(repo.find).toHaveBeenCalledWith({
        where: { connectionId: CONN_ID, organizationId: ORG_ID },
        order: { clusterName: 'ASC' },
      });
      expect(result).toEqual(items);
    });
  });

  describe('findById', () => {
    it('queries by id + organizationId', async () => {
      const entity = sampleCluster();
      repo.findOne.mockResolvedValue(entity);

      const result = await service.findById('cl-1', ORG_ID);

      expect(repo.findOne).toHaveBeenCalledWith({ where: { id: 'cl-1', organizationId: ORG_ID } });
      expect(result).toEqual(entity);
    });
  });

  describe('findByName', () => {
    it('queries by connectionId + clusterName (not scoped by org)', async () => {
      const entity = sampleCluster();
      repo.findOne.mockResolvedValue(entity);

      const result = await service.findByName(CONN_ID, 'prod-cluster-0');

      expect(repo.findOne).toHaveBeenCalledWith({ where: { connectionId: CONN_ID, clusterName: 'prod-cluster-0' } });
      expect(result).toEqual(entity);
    });
  });

  describe('save', () => {
    it('persists single entity', async () => {
      const entity = sampleCluster();
      const result = await service.save(entity);
      expect(repo.save).toHaveBeenCalledWith(entity);
      expect(result).toEqual(entity);
    });
  });

  describe('saveBatch', () => {
    it('is a no-op for empty array', async () => {
      await service.saveBatch([]);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('persists array of clusters', async () => {
      const entities = [sampleCluster(), sampleCluster({ id: 'cl-2', clusterName: 'cluster-1' })];
      repo.save.mockResolvedValue(entities);

      await service.saveBatch(entities);

      expect(repo.save).toHaveBeenCalledWith(entities);
    });
  });

  describe('update', () => {
    it('updates and refetches', async () => {
      const updated = sampleCluster({ clusterName: 'renamed' });
      repo.findOne.mockResolvedValue(updated);

      const result = await service.update('cl-1', ORG_ID, { clusterName: 'renamed' });

      expect(repo.update).toHaveBeenCalledWith({ id: 'cl-1', organizationId: ORG_ID }, { clusterName: 'renamed' });
      expect(result.clusterName).toBe('renamed');
    });
  });

  describe('softDelete', () => {
    it('deletes by id only', async () => {
      await service.softDelete('cl-1');
      expect(repo.delete).toHaveBeenCalledWith('cl-1');
    });
  });

  describe('softDeleteByConnection', () => {
    it('deletes all clusters for a connection scoped to org', async () => {
      await service.softDeleteByConnection(CONN_ID, ORG_ID);
      expect(repo.delete).toHaveBeenCalledWith({ connectionId: CONN_ID, organizationId: ORG_ID });
    });
  });

  describe('error paths', () => {
    it('propagates findOne errors', async () => {
      repo.findOne.mockRejectedValue(new Error('conn lost'));
      await expect(service.findById('cl-1', ORG_ID)).rejects.toThrow('conn lost');
    });

    it('propagates saveBatch errors', async () => {
      repo.save.mockRejectedValue(new Error('batch failed'));
      await expect(service.saveBatch([sampleCluster()])).rejects.toThrow('batch failed');
    });

    it('propagates delete errors', async () => {
      repo.delete.mockRejectedValue(new Error('locked'));
      await expect(service.softDelete('cl-1')).rejects.toThrow('locked');
    });
  });
});

// ---------------------------------------------------------------------------
// TypeormAtlasCollectionScheduleRepository
// ---------------------------------------------------------------------------

describe('TypeormAtlasCollectionScheduleRepository', () => {
  let service: TypeormAtlasCollectionScheduleRepository;
  let repo: any;

  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      save: jest.fn((e: any) => Promise.resolve(Array.isArray(e) ? e : { ...e })),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    service = new TypeormAtlasCollectionScheduleRepository(repo);
  });

  describe('findByConnection', () => {
    it('returns schedules ordered by nextRunAt ASC', async () => {
      const items = [sampleSchedule()];
      repo.find.mockResolvedValue(items);

      const result = await service.findByConnection(CONN_ID);

      expect(repo.find).toHaveBeenCalledWith({
        where: { connectionId: CONN_ID },
        order: { nextRunAt: 'ASC' },
      });
      expect(result).toEqual(items);
    });
  });

  describe('findById', () => {
    it('queries by id only', async () => {
      const entity = sampleSchedule();
      repo.findOne.mockResolvedValue(entity);

      const result = await service.findById('sch-1');

      expect(repo.findOne).toHaveBeenCalledWith({ where: { id: 'sch-1' } });
      expect(result).toEqual(entity);
    });
  });

  describe('findDueSchedules', () => {
    it('returns active schedules with nextRunAt <= now ordered ASC', async () => {
      const now = new Date('2026-01-01T12:00:00Z');
      const items = [sampleSchedule({ nextRunAt: new Date('2026-01-01T11:00:00Z') })];
      repo.find.mockResolvedValue(items);

      const result = await service.findDueSchedules(now);

      expect(repo.find).toHaveBeenCalledWith({
        where: expect.objectContaining({
          isActive: true,
          nextRunAt: expect.anything(),
        }),
        order: { nextRunAt: 'ASC' },
      });
      expect(result).toEqual(items);
    });
  });

  describe('findActive', () => {
    it('returns schedules where isActive=true', async () => {
      const items = [sampleSchedule()];
      repo.find.mockResolvedValue(items);

      const result = await service.findActive();

      expect(repo.find).toHaveBeenCalledWith({ where: { isActive: true } });
      expect(result).toEqual(items);
    });
  });

  describe('save', () => {
    it('persists single schedule entity', async () => {
      const entity = sampleSchedule();
      const result = await service.save(entity);
      expect(repo.save).toHaveBeenCalledWith(entity);
      expect(result).toEqual(entity);
    });
  });

  describe('saveBatch', () => {
    it('persists array of schedules', async () => {
      const entities = [sampleSchedule(), sampleSchedule({ id: 'sch-2' })];
      repo.save.mockResolvedValue(entities);

      await service.saveBatch(entities);

      expect(repo.save).toHaveBeenCalledWith(entities);
    });
  });

  describe('updateLastRun', () => {
    it('writes lastRunAt, nextRunAt, and clears lastError when no error', async () => {
      const lastRun = new Date('2026-01-01T11:00:00Z');
      const nextRun = new Date('2026-01-01T12:00:00Z');

      await service.updateLastRun('sch-1', lastRun, nextRun);

      expect(repo.update).toHaveBeenCalledWith('sch-1', {
        lastRunAt: lastRun,
        nextRunAt: nextRun,
        lastError: null,
      });
    });

    it('writes error message when provided', async () => {
      await service.updateLastRun('sch-1', new Date(), new Date(), 'boom');

      expect(repo.update).toHaveBeenCalledWith('sch-1', expect.objectContaining({
        lastError: 'boom',
      }));
    });
  });

  describe('activate', () => {
    it('sets isActive=true', async () => {
      await service.activate('sch-1');
      expect(repo.update).toHaveBeenCalledWith('sch-1', { isActive: true });
    });
  });

  describe('deactivate', () => {
    it('sets isActive=false', async () => {
      await service.deactivate('sch-1');
      expect(repo.update).toHaveBeenCalledWith('sch-1', { isActive: false });
    });
  });

  describe('deactivateByConnection', () => {
    it('deactivates all active schedules for a connection', async () => {
      await service.deactivateByConnection(CONN_ID);

      expect(repo.update).toHaveBeenCalledWith(
        { connectionId: CONN_ID, isActive: true },
        { isActive: false },
      );
    });
  });

  describe('softDelete', () => {
    it('deletes by id', async () => {
      await service.softDelete('sch-1');
      expect(repo.delete).toHaveBeenCalledWith('sch-1');
    });
  });

  describe('error paths', () => {
    it('propagates find errors', async () => {
      repo.find.mockRejectedValue(new Error('conn lost'));
      await expect(service.findByConnection(CONN_ID)).rejects.toThrow('conn lost');
    });

    it('propagates save errors', async () => {
      repo.save.mockRejectedValue(new Error('fk violation'));
      await expect(service.save({} as any)).rejects.toThrow('fk violation');
    });

    it('propagates update errors', async () => {
      repo.update.mockRejectedValue(new Error('optimistic lock'));
      await expect(service.activate('sch-1')).rejects.toThrow('optimistic lock');
    });

    it('propagates delete errors', async () => {
      repo.delete.mockRejectedValue(new Error('locked'));
      await expect(service.softDelete('sch-1')).rejects.toThrow('locked');
    });
  });
});
