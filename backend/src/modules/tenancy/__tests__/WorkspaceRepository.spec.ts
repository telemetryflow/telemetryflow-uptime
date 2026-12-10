/**
 * Unit tests for WorkspaceRepository (tenancy infrastructure layer).
 *
 * Mocks the TypeORM Repository<WorkspaceEntity> directly.
 */

import { Repository } from 'typeorm';
import { WorkspaceRepository } from '../infrastructure/persistence/repositories/WorkspaceRepository';
import { WorkspaceEntity } from '../infrastructure/persistence/entities/Workspace.entity';
import { WorkspaceId } from '../domain/value-objects/WorkspaceId';
import { OrganizationId } from '../domain/value-objects/OrganizationId';

// ── fixtures ──────────────────────────────────────────────────────────────────

const WORKSPACE_UUID = '550e8400-e29b-41d4-a716-446655440020';
const ORG_UUID = '550e8400-e29b-41d4-a716-446655440010';
const NOW = new Date('2025-01-01T00:00:00Z');

function makeWorkspaceEntity(overrides: Partial<WorkspaceEntity> = {}): WorkspaceEntity {
  const e = new WorkspaceEntity();
  e.workspaceId = WORKSPACE_UUID;
  e.name = 'Default Workspace';
  e.code = 'default';
  e.description = 'Primary workspace';
  e.organizationId = ORG_UUID;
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
}> = {}): jest.Mocked<Pick<Repository<WorkspaceEntity>, 'find' | 'findOne' | 'save' | 'softDelete'>> {
  return {
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue(null),
    save: jest.fn().mockResolvedValue(undefined),
    softDelete: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as any;
}

function makeRepo(typeOrmRepo = makeMockTypeOrmRepo()): {
  repo: WorkspaceRepository;
  mock: ReturnType<typeof makeMockTypeOrmRepo>;
} {
  const repo = new WorkspaceRepository(typeOrmRepo as unknown as Repository<WorkspaceEntity>);
  return { repo, mock: typeOrmRepo };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('WorkspaceRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── findAll() ────────────────────────────────────────────────────────────────

  describe('findAll()', () => {
    it('should return an empty array when no workspaces exist', async () => {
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
      const entity = makeWorkspaceEntity({ name: 'Default Workspace' });
      const { repo } = makeRepo(makeMockTypeOrmRepo({ find: jest.fn().mockResolvedValue([entity]) }));

      // Act
      const result = await repo.findAll();

      // Assert
      expect(result).toHaveLength(1);
      expect(result[0].getName()).toBe('Default Workspace');
      expect(result[0].getId().getValue()).toBe(WORKSPACE_UUID);
    });

    it('should call find with organizationId filter when provided', async () => {
      // Arrange
      const find = jest.fn().mockResolvedValue([]);
      const { repo } = makeRepo(makeMockTypeOrmRepo({ find }));
      const orgId = OrganizationId.create(ORG_UUID);

      // Act
      await repo.findAll(orgId);

      // Assert
      expect(find).toHaveBeenCalledWith({ where: { organizationId: ORG_UUID } });
    });

    it('should call find with empty where clause when no organizationId is provided', async () => {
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
      const entity = makeWorkspaceEntity();
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(entity) }));
      const id = WorkspaceId.create(WORKSPACE_UUID);

      // Act
      const result = await repo.findById(id);

      // Assert
      expect(result).not.toBeNull();
      expect(result!.getId().getValue()).toBe(WORKSPACE_UUID);
      expect(result!.getCode()).toBe('default');
    });

    it('should return null when the entity is not found', async () => {
      // Arrange
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(null) }));
      const id = WorkspaceId.create(WORKSPACE_UUID);

      // Act
      const result = await repo.findById(id);

      // Assert
      expect(result).toBeNull();
    });

    it('should call findOne with the correct where clause', async () => {
      // Arrange
      const findOne = jest.fn().mockResolvedValue(null);
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne }));
      const id = WorkspaceId.create(WORKSPACE_UUID);

      // Act
      await repo.findById(id);

      // Assert
      expect(findOne).toHaveBeenCalledWith({ where: { workspaceId: WORKSPACE_UUID } });
    });
  });

  // ── findByCode() ─────────────────────────────────────────────────────────────

  describe('findByCode()', () => {
    it('should return a domain object when matched by code', async () => {
      // Arrange
      const entity = makeWorkspaceEntity({ code: 'default' });
      const { repo } = makeRepo(makeMockTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(entity) }));

      // Act
      const result = await repo.findByCode('default');

      // Assert
      expect(result).not.toBeNull();
      expect(result!.getCode()).toBe('default');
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
      const entity = makeWorkspaceEntity();
      const save = jest.fn().mockResolvedValue(undefined);
      const { repo, mock } = makeRepo(makeMockTypeOrmRepo({
        findOne: jest.fn().mockResolvedValue(entity),
        save,
      }));
      const id = WorkspaceId.create(WORKSPACE_UUID);
      const workspace = (await repo.findById(id))!;
      mock.save.mockClear();

      // Act
      await repo.save(workspace);

      // Assert
      expect(save).toHaveBeenCalledTimes(1);
      const persistedArg = save.mock.calls[0][0] as Partial<WorkspaceEntity>;
      expect(persistedArg.workspaceId).toBe(WORKSPACE_UUID);
      expect(persistedArg.name).toBe('Default Workspace');
    });
  });

  // ── delete() ─────────────────────────────────────────────────────────────────

  describe('delete()', () => {
    it('should call repository.softDelete with the correct where clause', async () => {
      // Arrange
      const softDelete = jest.fn().mockResolvedValue(undefined);
      const { repo } = makeRepo(makeMockTypeOrmRepo({ softDelete }));
      const id = WorkspaceId.create(WORKSPACE_UUID);

      // Act
      await repo.delete(id);

      // Assert
      expect(softDelete).toHaveBeenCalledWith({ workspaceId: WORKSPACE_UUID });
    });
  });
});
