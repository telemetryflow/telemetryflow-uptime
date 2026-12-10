/**
 * Unit tests for RegionRepository (tenancy infrastructure layer).
 *
 * Mocks the TypeORM Repository<RegionEntity> directly.
 */

import { Repository } from 'typeorm';
import { RegionRepository } from '../infrastructure/persistence/repositories/RegionRepository';
import { RegionEntity } from '../infrastructure/persistence/entities/Region.entity';
import { RegionId } from '../domain/value-objects/RegionId';

// ── fixtures ──────────────────────────────────────────────────────────────────

const REGION_UUID = '550e8400-e29b-41d4-a716-446655440001';
const NOW = new Date('2025-01-01T00:00:00Z');

function makeRegionEntity(overrides: Partial<RegionEntity> = {}): RegionEntity {
  const e = new RegionEntity();
  e.id = REGION_UUID;
  e.name = 'Asia Pacific';
  e.code = 'ap-southeast-1';
  e.description = 'Singapore region';
  e.isActive = true;
  e.createdAt = NOW;
  e.updatedAt = NOW;
  e.deletedAt = null as unknown as Date;
  return Object.assign(e, overrides);
}

// ── mock builder ──────────────────────────────────────────────────────────────

function makeMockTypeOrmRepo(overrides: Partial<{
  find: jest.Mock;
  findOne: jest.Mock;
  save: jest.Mock;
  softDelete: jest.Mock;
}> = {}): jest.Mocked<Pick<Repository<RegionEntity>, 'find' | 'findOne' | 'save' | 'softDelete'>> {
  return {
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue(null),
    save: jest.fn().mockResolvedValue(undefined),
    softDelete: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as any;
}

function makeRepo(typeOrmRepo = makeMockTypeOrmRepo()): {
  repo: RegionRepository;
  mock: ReturnType<typeof makeMockTypeOrmRepo>;
} {
  const repo = new RegionRepository(typeOrmRepo as unknown as Repository<RegionEntity>);
  return { repo, mock: typeOrmRepo };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('RegionRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── findAll() ────────────────────────────────────────────────────────────────

  describe('findAll()', () => {
    it('should return an empty array when no regions exist', async () => {
      // Arrange
      const { repo, mock } = makeRepo(makeMockTypeOrmRepo({ find: jest.fn().mockResolvedValue([]) }));

      // Act
      const result = await repo.findAll();

      // Assert
      expect(result).toEqual([]);
      expect(mock.find).toHaveBeenCalledTimes(1);
    });

    it('should return mapped domain objects when entities exist', async () => {
      // Arrange
      const entity = makeRegionEntity({ name: 'Asia Pacific' });
      const { repo } = makeRepo(makeMockTypeOrmRepo({ find: jest.fn().mockResolvedValue([entity]) }));

      // Act
      const result = await repo.findAll();

      // Assert
      expect(result).toHaveLength(1);
      expect(result[0].getName()).toBe('Asia Pacific');
      expect(result[0].getId().getValue()).toBe(REGION_UUID);
    });

    it('should return multiple regions when multiple entities exist', async () => {
      // Arrange
      const entities = [
        makeRegionEntity({ id: REGION_UUID, name: 'AP' }),
        makeRegionEntity({ id: '660e8400-e29b-41d4-a716-446655440001', name: 'EU', code: 'eu-west-1' }),
      ];
      const { repo } = makeRepo(makeMockTypeOrmRepo({ find: jest.fn().mockResolvedValue(entities) }));

      // Act
      const result = await repo.findAll();

      // Assert
      expect(result).toHaveLength(2);
    });
  });

  // ── findById() ───────────────────────────────────────────────────────────────

  describe('findById()', () => {
    it('should return a domain object when the entity is found', async () => {
      // Arrange
      const entity = makeRegionEntity();
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(entity) }));
      const id = RegionId.create(REGION_UUID);

      // Act
      const result = await repo.findById(id);

      // Assert
      expect(result).not.toBeNull();
      expect(result!.getId().getValue()).toBe(REGION_UUID);
      expect(result!.getCode()).toBe('ap-southeast-1');
    });

    it('should return null when the entity is not found', async () => {
      // Arrange
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(null) }));
      const id = RegionId.create(REGION_UUID);

      // Act
      const result = await repo.findById(id);

      // Assert
      expect(result).toBeNull();
    });

    it('should call findOne with the correct where clause', async () => {
      // Arrange
      const findOne = jest.fn().mockResolvedValue(null);
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne }));
      const id = RegionId.create(REGION_UUID);

      // Act
      await repo.findById(id);

      // Assert
      expect(findOne).toHaveBeenCalledWith({ where: { id: REGION_UUID } });
    });
  });

  // ── findByCode() ─────────────────────────────────────────────────────────────

  describe('findByCode()', () => {
    it('should return a domain object when matched by code', async () => {
      // Arrange
      const entity = makeRegionEntity({ code: 'ap-southeast-1' });
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(entity) }));

      // Act
      const result = await repo.findByCode('ap-southeast-1');

      // Assert
      expect(result).not.toBeNull();
      expect(result!.getCode()).toBe('ap-southeast-1');
    });

    it('should return null when no entity matches the code', async () => {
      // Arrange
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(null) }));

      // Act
      const result = await repo.findByCode('nonexistent');

      // Assert
      expect(result).toBeNull();
    });
  });

  // ── save() ───────────────────────────────────────────────────────────────────

  describe('save()', () => {
    it('should call repository.save with the persistence representation', async () => {
      // Arrange
      const entity = makeRegionEntity();
      const save = jest.fn().mockResolvedValue(undefined);
      const { repo, mock } = makeRepo(makeMockTypeOrmRepo({
        findOne: jest.fn().mockResolvedValue(entity),
        save,
      }));
      const id = RegionId.create(REGION_UUID);
      const region = (await repo.findById(id))!;
      mock.save.mockClear();

      // Act
      await repo.save(region);

      // Assert
      expect(save).toHaveBeenCalledTimes(1);
      const persistedArg = save.mock.calls[0][0] as Partial<RegionEntity>;
      expect(persistedArg.id).toBe(REGION_UUID);
      expect(persistedArg.name).toBe('Asia Pacific');
    });
  });

  // ── delete() ─────────────────────────────────────────────────────────────────

  describe('delete()', () => {
    it('should call repository.softDelete with the region UUID', async () => {
      // Arrange
      const softDelete = jest.fn().mockResolvedValue(undefined);
      const { repo } = makeRepo(makeMockTypeOrmRepo({ softDelete }));
      const id = RegionId.create(REGION_UUID);

      // Act
      await repo.delete(id);

      // Assert
      expect(softDelete).toHaveBeenCalledWith(REGION_UUID);
    });
  });
});
