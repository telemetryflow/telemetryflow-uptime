/**
 * Unit tests for OrganizationRepository (tenancy infrastructure layer).
 *
 * Mocks the TypeORM Repository<OrganizationEntity> directly.
 * No Test.createTestingModule — the repository is instantiated with the mock passed in.
 */

import { Repository } from 'typeorm';
import { OrganizationRepository } from '../infrastructure/persistence/repositories/OrganizationRepository';
import { OrganizationEntity } from '../infrastructure/persistence/entities/Organization.entity';
import { OrganizationId } from '../domain/value-objects/OrganizationId';
import { RegionId } from '../domain/value-objects/RegionId';

// ── fixtures ──────────────────────────────────────────────────────────────────

const ORG_UUID = '550e8400-e29b-41d4-a716-446655440010';
const REGION_UUID = '550e8400-e29b-41d4-a716-446655440001';
const NOW = new Date('2025-01-01T00:00:00Z');

function makeOrgEntity(overrides: Partial<OrganizationEntity> = {}): OrganizationEntity {
  const e = new OrganizationEntity();
  e.organizationId = ORG_UUID;
  e.name = 'Acme Corp';
  e.code = 'acme';
  e.description = 'Test organization';
  e.domain = 'acme.com';
  e.regionId = REGION_UUID;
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
}> = {}): jest.Mocked<Pick<Repository<OrganizationEntity>, 'find' | 'findOne' | 'save' | 'softDelete'>> {
  return {
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue(null),
    save: jest.fn().mockResolvedValue(undefined),
    softDelete: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as any;
}

function makeRepo(typeOrmRepo = makeMockTypeOrmRepo()): {
  repo: OrganizationRepository;
  mock: ReturnType<typeof makeMockTypeOrmRepo>;
} {
  const repo = new OrganizationRepository(typeOrmRepo as unknown as Repository<OrganizationEntity>);
  return { repo, mock: typeOrmRepo };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('OrganizationRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── findAll() ────────────────────────────────────────────────────────────────

  describe('findAll()', () => {
    it('should return an empty array when no organizations exist', async () => {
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
      const entity = makeOrgEntity({ name: 'Acme Corp' });
      const { repo } = makeRepo(makeMockTypeOrmRepo({ find: jest.fn().mockResolvedValue([entity]) }));

      // Act
      const result = await repo.findAll();

      // Assert
      expect(result).toHaveLength(1);
      expect(result[0].getName()).toBe('Acme Corp');
      expect(result[0].getId().getValue()).toBe(ORG_UUID);
    });

    it('should call find with regionId filter when a RegionId is provided', async () => {
      // Arrange
      const find = jest.fn().mockResolvedValue([]);
      const { repo } = makeRepo(makeMockTypeOrmRepo({ find }));
      const regionId = RegionId.create(REGION_UUID);

      // Act
      await repo.findAll(regionId);

      // Assert
      expect(find).toHaveBeenCalledWith({ where: { regionId: REGION_UUID } });
    });

    it('should call find with an empty where clause when no regionId is provided', async () => {
      // Arrange
      const find = jest.fn().mockResolvedValue([]);
      const { repo } = makeRepo(makeMockTypeOrmRepo({ find }));

      // Act
      await repo.findAll();

      // Assert
      expect(find).toHaveBeenCalledWith({ where: {} });
    });
  });

  // ── findById() ───────────────────────────────────────────────────────────────

  describe('findById()', () => {
    it('should return a domain object when the entity is found', async () => {
      // Arrange
      const entity = makeOrgEntity();
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(entity) }));
      const id = OrganizationId.create(ORG_UUID);

      // Act
      const result = await repo.findById(id);

      // Assert
      expect(result).not.toBeNull();
      expect(result!.getId().getValue()).toBe(ORG_UUID);
      expect(result!.getCode()).toBe('acme');
    });

    it('should return null when the entity is not found', async () => {
      // Arrange
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(null) }));
      const id = OrganizationId.create(ORG_UUID);

      // Act
      const result = await repo.findById(id);

      // Assert
      expect(result).toBeNull();
    });

    it('should call findOne with the correct where clause', async () => {
      // Arrange
      const findOne = jest.fn().mockResolvedValue(null);
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne }));
      const id = OrganizationId.create(ORG_UUID);

      // Act
      await repo.findById(id);

      // Assert
      expect(findOne).toHaveBeenCalledWith({ where: { organizationId: ORG_UUID } });
    });
  });

  // ── findByCode() ─────────────────────────────────────────────────────────────

  describe('findByCode()', () => {
    it('should return a domain object when matched by code', async () => {
      // Arrange
      const entity = makeOrgEntity({ code: 'acme' });
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(entity) }));

      // Act
      const result = await repo.findByCode('acme');

      // Assert
      expect(result).not.toBeNull();
      expect(result!.getCode()).toBe('acme');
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
      const entity = makeOrgEntity();
      const save = jest.fn().mockResolvedValue(undefined);
      const { repo, mock } = makeRepo(makeMockTypeOrmRepo({
        findOne: jest.fn().mockResolvedValue(entity),
        save,
      }));
      const id = OrganizationId.create(ORG_UUID);
      const organization = (await repo.findById(id))!;
      mock.save.mockClear();

      // Act
      await repo.save(organization);

      // Assert
      expect(save).toHaveBeenCalledTimes(1);
      const persistedArg = save.mock.calls[0][0] as Partial<OrganizationEntity>;
      expect(persistedArg.organizationId).toBe(ORG_UUID);
      expect(persistedArg.name).toBe('Acme Corp');
    });
  });

  // ── delete() ─────────────────────────────────────────────────────────────────

  describe('delete()', () => {
    it('should call repository.softDelete with the correct where clause', async () => {
      // Arrange
      const softDelete = jest.fn().mockResolvedValue(undefined);
      const { repo } = makeRepo(makeMockTypeOrmRepo({ softDelete }));
      const id = OrganizationId.create(ORG_UUID);

      // Act
      await repo.delete(id);

      // Assert
      expect(softDelete).toHaveBeenCalledWith({ organizationId: ORG_UUID });
    });
  });
});
