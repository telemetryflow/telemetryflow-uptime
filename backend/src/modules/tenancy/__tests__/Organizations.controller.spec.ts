/**
 * Unit tests for OrganizationsController (tenancy module).
 *
 * Uses Test.createTestingModule() with a mocked repository and bypassed guards.
 * Covers: list, getById, create, update, delete, activate, deactivate.
 */

import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { OrganizationsController } from '../presentation/controllers/Organizations.controller';

// ── shared test data ──────────────────────────────────────────────────────────

const REGION_UUID = '550e8400-e29b-41d4-a716-446655440001';
const ORG_UUID = '550e8400-e29b-41d4-a716-446655440010';

// Platform-admin request (Super Administrator) — bypasses org scoping, so the
// handlers behave exactly as before the IDOR fix (enumerate all, no org check).
const PLATFORM_REQ = {
  user: { organizationId: ORG_UUID, roles: ['Super Administrator'] },
} as any;

function makeOrgAggregate(overrides: {
  id?: string;
  name?: string;
  code?: string;
  isActive?: boolean;
} = {}) {
  return {
    getId: () => ({ getValue: () => overrides.id ?? ORG_UUID }),
    getName: () => overrides.name ?? 'TelemetryFlow',
    getCode: () => overrides.code ?? 'tf',
    getDescription: () => null as string | null,
    getDomain: () => null as string | null,
    getRegionId: () => ({ getValue: () => REGION_UUID }),
    getIsActive: () => overrides.isActive ?? true,
    getCreatedAt: () => new Date('2025-01-01T00:00:00Z'),
    getUpdatedAt: () => new Date('2025-01-01T00:00:00Z'),
    updateDetails: jest.fn(),
    activate: jest.fn(),
    deactivate: jest.fn(),
  };
}

// ── mock repository ───────────────────────────────────────────────────────────

type MockOrgRepo = {
  findAll: jest.Mock;
  findById: jest.Mock;
  findByCode: jest.Mock;
  save: jest.Mock;
  delete: jest.Mock;
};

function makeMockRepo(overrides: Partial<MockOrgRepo> = {}): MockOrgRepo {
  return {
    findAll: jest.fn().mockResolvedValue([]),
    findById: jest.fn().mockResolvedValue(null),
    findByCode: jest.fn().mockResolvedValue(null),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

// ── module builder ────────────────────────────────────────────────────────────

async function buildModule(repo: MockOrgRepo): Promise<{
  controller: OrganizationsController;
  repo: MockOrgRepo;
}> {
  const module: TestingModule = await Test.createTestingModule({
    controllers: [OrganizationsController],
    providers: [
      {
        provide: 'ITenancyOrganizationRepository',
        useValue: repo,
      },
    ],
  })
    .overrideGuard(
      require('@/modules/auth/guards/jwt-auth.guard').JwtAuthGuard,
    )
    .useValue({ canActivate: () => true })
    .overrideGuard(
      require('@/modules/auth/guards/permissions.guard').PermissionsGuard,
    )
    .useValue({ canActivate: () => true })
    .compile();

  const controller = module.get<OrganizationsController>(OrganizationsController);
  return { controller, repo };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('OrganizationsController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── list() ───────────────────────────────────────────────────────────────────

  describe('list()', () => {
    it('should return an empty array when no organizations exist', async () => {
      // Arrange
      const repo = makeMockRepo({ findAll: jest.fn().mockResolvedValue([]) });
      const { controller } = await buildModule(repo);

      // Act
      const result = await controller.list(PLATFORM_REQ);

      // Assert
      expect(result).toEqual([]);
    });

    it('should return mapped organizations when they exist', async () => {
      // Arrange
      const org = makeOrgAggregate({ name: 'Acme' });
      const repo = makeMockRepo({ findAll: jest.fn().mockResolvedValue([org]) });
      const { controller } = await buildModule(repo);

      // Act
      const result = await controller.list(PLATFORM_REQ);

      // Assert
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Acme');
    });

    it('should call findAll with a RegionId when regionId query param is provided', async () => {
      // Arrange
      const findAll = jest.fn().mockResolvedValue([]);
      const repo = makeMockRepo({ findAll });
      const { controller } = await buildModule(repo);

      // Act
      await controller.list(PLATFORM_REQ, REGION_UUID);

      // Assert — findAll is called with a RegionId VO, not a raw string
      expect(findAll).toHaveBeenCalledTimes(1);
      const arg = findAll.mock.calls[0][0];
      expect(arg).toBeDefined();
      expect(arg.getValue()).toBe(REGION_UUID);
    });

    it('should call findAll with undefined when no regionId provided', async () => {
      // Arrange
      const findAll = jest.fn().mockResolvedValue([]);
      const repo = makeMockRepo({ findAll });
      const { controller } = await buildModule(repo);

      // Act
      await controller.list(PLATFORM_REQ, undefined);

      // Assert
      expect(findAll).toHaveBeenCalledWith(undefined);
    });
  });

  // ── getById() ────────────────────────────────────────────────────────────────

  describe('getById()', () => {
    it('should return the organization DTO when found', async () => {
      // Arrange
      const org = makeOrgAggregate({ id: ORG_UUID, name: 'TestOrg' });
      const repo = makeMockRepo({ findById: jest.fn().mockResolvedValue(org) });
      const { controller } = await buildModule(repo);

      // Act
      const result = await controller.getById(PLATFORM_REQ, ORG_UUID);

      // Assert
      expect(result.name).toBe('TestOrg');
      expect(result.organizationId).toBe(ORG_UUID);
    });

    it('should throw NotFoundException when organization is not found', async () => {
      // Arrange
      const repo = makeMockRepo({ findById: jest.fn().mockResolvedValue(null) });
      const { controller } = await buildModule(repo);

      // Act / Assert
      await expect(controller.getById(PLATFORM_REQ, ORG_UUID)).rejects.toThrow(NotFoundException);
    });
  });

  // ── create() ─────────────────────────────────────────────────────────────────

  describe('create()', () => {
    it('should save and return the new organization', async () => {
      // Arrange
      const org = makeOrgAggregate({ name: 'New Org', code: 'new-org' });
      const OrganizationModule = await import('../domain/aggregates/Organization');
      jest.spyOn(OrganizationModule.Organization, 'create').mockReturnValue(org as any);

      const repo = makeMockRepo({
        findByCode: jest.fn().mockResolvedValue(null),
        save: jest.fn().mockResolvedValue(undefined),
      });
      const { controller } = await buildModule(repo);
      const dto = { name: 'New Org', code: 'new-org', regionId: REGION_UUID };

      // Act
      const result = await controller.create(dto as any);

      // Assert
      expect(repo.save).toHaveBeenCalledTimes(1);
      expect(result.name).toBe('New Org');

      jest.restoreAllMocks();
    });

    it('should throw ConflictException when code already exists', async () => {
      // Arrange
      const existing = makeOrgAggregate({ code: 'dup' });
      const repo = makeMockRepo({
        findByCode: jest.fn().mockResolvedValue(existing),
      });
      const { controller } = await buildModule(repo);
      const dto = { name: 'Dup Org', code: 'dup', regionId: REGION_UUID };

      // Act / Assert
      await expect(controller.create(dto as any)).rejects.toThrow(ConflictException);
    });

    it('should not call save when code conflict is detected', async () => {
      // Arrange
      const existing = makeOrgAggregate({ code: 'dup' });
      const save = jest.fn();
      const repo = makeMockRepo({
        findByCode: jest.fn().mockResolvedValue(existing),
        save,
      });
      const { controller } = await buildModule(repo);

      // Act
      await controller.create({ name: 'X', code: 'dup', regionId: REGION_UUID } as any).catch(() => undefined);

      // Assert
      expect(save).not.toHaveBeenCalled();
    });
  });

  // ── update() ─────────────────────────────────────────────────────────────────

  describe('update()', () => {
    it('should update the organization and return the DTO', async () => {
      // Arrange
      const org = makeOrgAggregate({ id: ORG_UUID });
      const repo = makeMockRepo({
        findById: jest.fn().mockResolvedValue(org),
        save: jest.fn().mockResolvedValue(undefined),
      });
      const { controller } = await buildModule(repo);

      // Act
      await controller.update(PLATFORM_REQ, ORG_UUID, { name: 'Updated' } as any);

      // Assert
      expect(org.updateDetails).toHaveBeenCalledWith('Updated', undefined, undefined);
      expect(repo.save).toHaveBeenCalledWith(org);
    });

    it('should throw NotFoundException when updating a non-existent org', async () => {
      // Arrange
      const repo = makeMockRepo({ findById: jest.fn().mockResolvedValue(null) });
      const { controller } = await buildModule(repo);

      // Act / Assert
      await expect(controller.update(PLATFORM_REQ, ORG_UUID, { name: 'X' } as any)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── delete() ─────────────────────────────────────────────────────────────────

  describe('delete()', () => {
    it('should call repository.delete with the correct OrganizationId', async () => {
      // Arrange
      const org = makeOrgAggregate({ id: ORG_UUID });
      const repoDelete = jest.fn().mockResolvedValue(undefined);
      const repo = makeMockRepo({
        findById: jest.fn().mockResolvedValue(org),
        delete: repoDelete,
      });
      const { controller } = await buildModule(repo);

      // Act
      await controller.delete(PLATFORM_REQ, ORG_UUID);

      // Assert
      expect(repoDelete).toHaveBeenCalledTimes(1);
      const arg = repoDelete.mock.calls[0][0];
      expect(arg.getValue()).toBe(ORG_UUID);
    });

    it('should throw NotFoundException when deleting a non-existent org', async () => {
      // Arrange
      const repo = makeMockRepo({ findById: jest.fn().mockResolvedValue(null) });
      const { controller } = await buildModule(repo);

      // Act / Assert
      await expect(controller.delete(PLATFORM_REQ, ORG_UUID)).rejects.toThrow(NotFoundException);
    });
  });

  // ── activate() / deactivate() ─────────────────────────────────────────────────

  describe('activate()', () => {
    it('should call org.activate() and save the organization', async () => {
      // Arrange
      const org = makeOrgAggregate({ isActive: false });
      const repo = makeMockRepo({
        findById: jest.fn().mockResolvedValue(org),
        save: jest.fn().mockResolvedValue(undefined),
      });
      const { controller } = await buildModule(repo);

      // Act
      await controller.activate(PLATFORM_REQ, ORG_UUID);

      // Assert
      expect(org.activate).toHaveBeenCalledTimes(1);
      expect(repo.save).toHaveBeenCalledWith(org);
    });

    it('should throw NotFoundException when activating a non-existent org', async () => {
      // Arrange
      const repo = makeMockRepo({ findById: jest.fn().mockResolvedValue(null) });
      const { controller } = await buildModule(repo);

      // Act / Assert
      await expect(controller.activate(PLATFORM_REQ, ORG_UUID)).rejects.toThrow(NotFoundException);
    });
  });

  describe('deactivate()', () => {
    it('should call org.deactivate() and save the organization', async () => {
      // Arrange
      const org = makeOrgAggregate({ isActive: true });
      const repo = makeMockRepo({
        findById: jest.fn().mockResolvedValue(org),
        save: jest.fn().mockResolvedValue(undefined),
      });
      const { controller } = await buildModule(repo);

      // Act
      await controller.deactivate(PLATFORM_REQ, ORG_UUID);

      // Assert
      expect(org.deactivate).toHaveBeenCalledTimes(1);
      expect(repo.save).toHaveBeenCalledWith(org);
    });

    it('should throw NotFoundException when deactivating a non-existent org', async () => {
      // Arrange
      const repo = makeMockRepo({ findById: jest.fn().mockResolvedValue(null) });
      const { controller } = await buildModule(repo);

      // Act / Assert
      await expect(controller.deactivate(PLATFORM_REQ, ORG_UUID)).rejects.toThrow(NotFoundException);
    });
  });
});
