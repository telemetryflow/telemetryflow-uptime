/**
 * Unit tests for TenantRepository (tenancy infrastructure layer).
 *
 * Mocks the TypeORM Repository<TenantEntity> directly.
 */

import { Repository } from 'typeorm';
import { TenantRepository } from '../infrastructure/persistence/repositories/TenantRepository';
import { TenantEntity } from '../infrastructure/persistence/entities/Tenant.entity';
import { TenantId } from '../domain/value-objects/TenantId';
import { WorkspaceId } from '../domain/value-objects/WorkspaceId';

// ── fixtures ──────────────────────────────────────────────────────────────────

const TENANT_UUID = '550e8400-e29b-41d4-a716-446655440030';
const WORKSPACE_UUID = '550e8400-e29b-41d4-a716-446655440020';
const NOW = new Date('2025-01-01T00:00:00Z');

function makeTenantEntity(overrides: Partial<TenantEntity> = {}): TenantEntity {
  const e = new TenantEntity();
  e.tenantId = TENANT_UUID;
  e.name = 'Acme Tenant';
  e.code = 'acme-tenant';
  e.description = 'Primary tenant';
  e.workspaceId = WORKSPACE_UUID;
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
}> = {}): jest.Mocked<Pick<Repository<TenantEntity>, 'find' | 'findOne' | 'save' | 'softDelete'>> {
  return {
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue(null),
    save: jest.fn().mockResolvedValue(undefined),
    softDelete: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as any;
}

function makeRepo(typeOrmRepo = makeMockTypeOrmRepo()): {
  repo: TenantRepository;
  mock: ReturnType<typeof makeMockTypeOrmRepo>;
} {
  const repo = new TenantRepository(typeOrmRepo as unknown as Repository<TenantEntity>);
  return { repo, mock: typeOrmRepo };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('TenantRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── findAll() ────────────────────────────────────────────────────────────────

  describe('findAll()', () => {
    it('should return an empty array when no tenants exist', async () => {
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
      const entity = makeTenantEntity({ name: 'Acme Tenant' });
      const { repo } = makeRepo(makeMockTypeOrmRepo({ find: jest.fn().mockResolvedValue([entity]) }));

      // Act
      const result = await repo.findAll();

      // Assert
      expect(result).toHaveLength(1);
      expect(result[0].getName()).toBe('Acme Tenant');
      expect(result[0].getId().getValue()).toBe(TENANT_UUID);
    });

    it('should call find with workspaceId filter when a WorkspaceId is provided', async () => {
      // Arrange
      const find = jest.fn().mockResolvedValue([]);
      const { repo } = makeRepo(makeMockTypeOrmRepo({ find }));
      const workspaceId = WorkspaceId.create(WORKSPACE_UUID);

      // Act
      await repo.findAll(workspaceId);

      // Assert
      expect(find).toHaveBeenCalledWith({ where: { workspaceId: WORKSPACE_UUID } });
    });

    it('should call find with empty where clause when no workspaceId is provided', async () => {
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
      const entity = makeTenantEntity();
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(entity) }));
      const id = TenantId.create(TENANT_UUID);

      // Act
      const result = await repo.findById(id);

      // Assert
      expect(result).not.toBeNull();
      expect(result!.getId().getValue()).toBe(TENANT_UUID);
      expect(result!.getCode()).toBe('acme-tenant');
    });

    it('should return null when the entity is not found', async () => {
      // Arrange
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(null) }));
      const id = TenantId.create(TENANT_UUID);

      // Act
      const result = await repo.findById(id);

      // Assert
      expect(result).toBeNull();
    });

    it('should call findOne with the correct where clause', async () => {
      // Arrange
      const findOne = jest.fn().mockResolvedValue(null);
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne }));
      const id = TenantId.create(TENANT_UUID);

      // Act
      await repo.findById(id);

      // Assert
      expect(findOne).toHaveBeenCalledWith({ where: { tenantId: TENANT_UUID } });
    });
  });

  // ── findByCode() ─────────────────────────────────────────────────────────────

  describe('findByCode()', () => {
    it('should return a domain object when matched by code', async () => {
      // Arrange
      const entity = makeTenantEntity({ code: 'acme-tenant' });
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(entity) }));

      // Act
      const result = await repo.findByCode('acme-tenant');

      // Assert
      expect(result).not.toBeNull();
      expect(result!.getCode()).toBe('acme-tenant');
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
      const entity = makeTenantEntity();
      const save = jest.fn().mockResolvedValue(undefined);
      const { repo, mock } = makeRepo(makeMockTypeOrmRepo({
        findOne: jest.fn().mockResolvedValue(entity),
        save,
      }));
      const id = TenantId.create(TENANT_UUID);
      const tenant = (await repo.findById(id))!;
      mock.save.mockClear();

      // Act
      await repo.save(tenant);

      // Assert
      expect(save).toHaveBeenCalledTimes(1);
      const persistedArg = save.mock.calls[0][0] as Partial<TenantEntity>;
      expect(persistedArg.tenantId).toBe(TENANT_UUID);
      expect(persistedArg.name).toBe('Acme Tenant');
    });
  });

  // ── delete() ─────────────────────────────────────────────────────────────────

  describe('delete()', () => {
    it('should call repository.softDelete with the correct where clause', async () => {
      // Arrange
      const softDelete = jest.fn().mockResolvedValue(undefined);
      const { repo } = makeRepo(makeMockTypeOrmRepo({ softDelete }));
      const id = TenantId.create(TENANT_UUID);

      // Act
      await repo.delete(id);

      // Assert
      expect(softDelete).toHaveBeenCalledWith({ tenantId: TENANT_UUID });
    });
  });
});
