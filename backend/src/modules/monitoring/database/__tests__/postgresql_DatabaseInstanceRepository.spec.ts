import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { IsNull } from 'typeorm';
import { DatabaseInstanceRepository } from '../db-postgresql/infrastructure/persistence/repositories/DatabaseInstanceRepository';
import { DatabaseInstanceEntity } from '../db-postgresql/infrastructure/persistence/entities/DatabaseInstance.entity';
import { DatabaseInstanceTagEntity } from '../db-postgresql/infrastructure/persistence/entities/DatabaseInstanceTag.entity';
import { DatabaseInstance } from '../db-postgresql/domain/aggregates/DatabaseInstance';

describe('DatabaseInstanceRepository', () => {
  let repository: DatabaseInstanceRepository;
  let typeOrmRepo: {
    findOne: jest.Mock;
    find: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
  };
  let tagRepo: {
    find: jest.Mock;
    save: jest.Mock;
  };

  const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

  function makeEntity(overrides: Partial<DatabaseInstanceEntity> = {}): DatabaseInstanceEntity {
    return {
      id: 'inst-001',
      name: 'test-instance',
      displayName: 'Test Instance',
      type: 'postgresql',
      host: 'db.example.com',
      port: 5432,
      version: '16.2',
      provider: 'aws-rds',
      region: 'us-east-1',
      status: 'healthy',
      connectionConfig: {
        host: 'db.example.com',
        port: 5432,
        username: 'admin',
        tlsEnabled: false,
      },
      collectionConfig: {},
      lastSeenAt: new Date(),
      metadata: null,
      organizationId: ORG_ID,
      workspaceId: null,
      tenantId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      tags: [],
      ...overrides,
    } as DatabaseInstanceEntity;
  }

  beforeEach(async () => {
    typeOrmRepo = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((entity) => entity),
      save: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    tagRepo = {
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DatabaseInstanceRepository,
        {
          provide: getRepositoryToken(DatabaseInstanceEntity),
          useValue: typeOrmRepo,
        },
        {
          provide: getRepositoryToken(DatabaseInstanceTagEntity),
          useValue: tagRepo,
        },
      ],
    }).compile();

    repository = module.get<DatabaseInstanceRepository>(DatabaseInstanceRepository);
  });

  // ---------------------------------------------------------------------------
  // findById
  // ---------------------------------------------------------------------------

  describe('findById', () => {
    it('should return a domain instance when entity is found', async () => {
      const entity = makeEntity();
      typeOrmRepo.findOne.mockResolvedValue(entity);

      const result = await repository.findById('inst-001', ORG_ID);

      expect(result).toBeDefined();
      expect(result).not.toBeNull();
      expect(result!.name).toBe('test-instance');
      expect(result!.organizationId).toBe(ORG_ID);
    });

    it('should return null when no entity is found', async () => {
      typeOrmRepo.findOne.mockResolvedValue(null);

      const result = await repository.findById('nonexistent', ORG_ID);

      expect(result).toBeNull();
    });

    it('should filter by deletedAt IsNull', async () => {
      typeOrmRepo.findOne.mockResolvedValue(null);

      await repository.findById('inst-001', ORG_ID);

      const findOptions = typeOrmRepo.findOne.mock.calls[0][0];
      expect(findOptions.where.deletedAt).toEqual(IsNull());
    });

    it('should filter by id and organizationId', async () => {
      typeOrmRepo.findOne.mockResolvedValue(null);

      await repository.findById('inst-001', ORG_ID);

      const findOptions = typeOrmRepo.findOne.mock.calls[0][0];
      expect(findOptions.where.id).toBe('inst-001');
      expect(findOptions.where.organizationId).toBe(ORG_ID);
    });
  });

  // ---------------------------------------------------------------------------
  // findByOrgId
  // ---------------------------------------------------------------------------

  describe('findByOrgId', () => {
    it('should return domain instances for an organization', async () => {
      const entities = [
        makeEntity({ id: 'inst-001', name: 'instance-1' }),
        makeEntity({ id: 'inst-002', name: 'instance-2' }),
      ];
      typeOrmRepo.find.mockResolvedValue(entities);

      const result = await repository.findByOrgId(ORG_ID);

      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('instance-1');
      expect(result[1].name).toBe('instance-2');
    });

    it('should return empty array when no instances exist', async () => {
      typeOrmRepo.find.mockResolvedValue([]);

      const result = await repository.findByOrgId(ORG_ID);

      expect(result).toEqual([]);
    });

    it('should order by createdAt DESC', async () => {
      typeOrmRepo.find.mockResolvedValue([]);

      await repository.findByOrgId(ORG_ID);

      const findOptions = typeOrmRepo.find.mock.calls[0][0];
      expect(findOptions.order).toEqual({ createdAt: 'DESC' });
    });

    it('should filter by organizationId and non-deleted', async () => {
      typeOrmRepo.find.mockResolvedValue([]);

      await repository.findByOrgId(ORG_ID);

      const findOptions = typeOrmRepo.find.mock.calls[0][0];
      expect(findOptions.where.organizationId).toBe(ORG_ID);
      expect(findOptions.where.deletedAt).toEqual(IsNull());
    });
  });

  // ---------------------------------------------------------------------------
  // findByStatus
  // ---------------------------------------------------------------------------

  describe('findByStatus', () => {
    it('should return instances filtered by status', async () => {
      const entities = [
        makeEntity({ id: 'inst-001', status: 'healthy' }),
      ];
      typeOrmRepo.find.mockResolvedValue(entities);

      const result = await repository.findByStatus(ORG_ID, 'healthy' as any);

      expect(result).toHaveLength(1);
      expect(result[0].status.toString()).toBe('healthy');
    });

    it('should order by name ASC', async () => {
      typeOrmRepo.find.mockResolvedValue([]);

      await repository.findByStatus(ORG_ID, 'healthy' as any);

      const findOptions = typeOrmRepo.find.mock.calls[0][0];
      expect(findOptions.order).toEqual({ name: 'ASC' });
    });

    it('should filter by organizationId, status, and non-deleted', async () => {
      typeOrmRepo.find.mockResolvedValue([]);

      await repository.findByStatus(ORG_ID, 'healthy' as any);

      const findOptions = typeOrmRepo.find.mock.calls[0][0];
      expect(findOptions.where.organizationId).toBe(ORG_ID);
      expect(findOptions.where.status).toBe('healthy');
      expect(findOptions.where.deletedAt).toEqual(IsNull());
    });
  });

  // ---------------------------------------------------------------------------
  // findByName
  // ---------------------------------------------------------------------------

  describe('findByName', () => {
    it('should return a domain instance when name matches', async () => {
      const entity = makeEntity({ name: 'prod-pg-01' });
      typeOrmRepo.findOne.mockResolvedValue(entity);

      const result = await repository.findByName(ORG_ID, 'prod-pg-01');

      expect(result).not.toBeNull();
      expect(result!.name).toBe('prod-pg-01');
    });

    it('should return null when no matching name exists', async () => {
      typeOrmRepo.findOne.mockResolvedValue(null);

      const result = await repository.findByName(ORG_ID, 'nonexistent');

      expect(result).toBeNull();
    });

    it('should filter by organizationId and name', async () => {
      typeOrmRepo.findOne.mockResolvedValue(null);

      await repository.findByName(ORG_ID, 'my-instance');

      const findOptions = typeOrmRepo.findOne.mock.calls[0][0];
      expect(findOptions.where.organizationId).toBe(ORG_ID);
      expect(findOptions.where.name).toBe('my-instance');
      expect(findOptions.where.deletedAt).toEqual(IsNull());
    });
  });

  // ---------------------------------------------------------------------------
  // save
  // ---------------------------------------------------------------------------

  describe('save', () => {
    it('should persist a domain instance and return the saved aggregate', async () => {
      const instance = DatabaseInstance.register({
        name: 'new-instance',
        connectionConfig: {
          host: 'db.example.com',
          port: 5432,
          username: 'admin',
          tlsEnabled: false,
        },
        organizationId: ORG_ID,
      });

      const savedEntity = makeEntity({
        id: instance.id.toString(),
        name: 'new-instance',
        organizationId: ORG_ID,
      });
      typeOrmRepo.create.mockReturnValue(savedEntity);
      typeOrmRepo.save.mockResolvedValue(savedEntity);

      const result = await repository.save(instance);

      expect(typeOrmRepo.create).toHaveBeenCalled();
      expect(typeOrmRepo.save).toHaveBeenCalledWith(savedEntity);
      expect(result).toBeDefined();
      expect(result.name).toBe('new-instance');
    });

    it('should map the domain aggregate to entity correctly before saving', async () => {
      const instance = DatabaseInstance.register({
        name: 'map-test',
        connectionConfig: {
          host: 'db.example.com',
          port: 5432,
          username: 'admin',
          tlsEnabled: false,
        },
        organizationId: ORG_ID,
      });

      const savedEntity = makeEntity({
        id: instance.id.toString(),
        name: 'map-test',
      });
      typeOrmRepo.create.mockReturnValue(savedEntity);
      typeOrmRepo.save.mockResolvedValue(savedEntity);

      await repository.save(instance);

      const createArg = typeOrmRepo.create.mock.calls[0][0];
      expect(createArg.name).toBe('map-test');
      expect(createArg.organizationId).toBe(ORG_ID);
      expect(createArg.type).toBe('postgresql');
    });
  });

  // ---------------------------------------------------------------------------
  // delete (soft delete)
  // ---------------------------------------------------------------------------

  describe('delete (soft delete)', () => {
    it('should soft delete by setting deletedAt timestamp', async () => {
      await repository.delete('inst-001');

      expect(typeOrmRepo.update).toHaveBeenCalledWith(
        'inst-001',
        expect.objectContaining({
          deletedAt: expect.any(Date),
        }),
      );
    });

    it('should not physically remove the record', async () => {
      await repository.delete('inst-001');

      // update is called, not a raw SQL DELETE
      expect(typeOrmRepo.update).toHaveBeenCalled();
      const updateCall = typeOrmRepo.update.mock.calls[0];
      expect(updateCall[0]).toBe('inst-001');
      expect(Object.keys(updateCall[1])).toContain('deletedAt');
    });
  });
});
