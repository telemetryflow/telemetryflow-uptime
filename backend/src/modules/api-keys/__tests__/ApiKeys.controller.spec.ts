/**
 * Unit tests for ApiKeysController.
 *
 * Uses Test.createTestingModule with mocked CommandBus and QueryBus.
 * Guards are bypassed to test pure controller logic.
 * Covers: create, list, get, update, delete, activate, deactivate.
 */

import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiKeysController } from '../presentation/controllers/ApiKeys.controller';
import { CreateApiKeyCommand } from '../application/commands/CreateApiKey.command';
import { UpdateApiKeyCommand } from '../application/commands/UpdateApiKey.command';
import { DeleteApiKeyCommand } from '../application/commands/DeleteApiKey.command';
import { ActivateApiKeyCommand } from '../application/commands/ActivateApiKey.command';
import { DeactivateApiKeyCommand } from '../application/commands/DeactivateApiKey.command';
import { ListApiKeysQuery } from '../application/queries/ListApiKeys.query';
import { GetApiKeyQuery } from '../application/queries/GetApiKey.query';
import { AuthenticatedUser } from '../../auth/interfaces/jwt-payload.interface';

// ── shared fixtures ───────────────────────────────────────────────────────────

const ORG_UUID = '550e8400-e29b-41d4-a716-446655440010';
const USER_UUID = '660e8400-e29b-41d4-a716-446655440001';
const KEY_UUID  = '770e8400-e29b-41d4-a716-446655440002';

function makeUser(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    userId: USER_UUID,
    organizationId: ORG_UUID,
    email: 'user@example.com',
    roles: [],
    permissions: [],
    ...overrides,
  } as unknown as AuthenticatedUser;
}

function makeReq(user: AuthenticatedUser = makeUser()): { user: AuthenticatedUser } {
  return { user };
}

const mockApiKeyDto = {
  id: KEY_UUID,
  name: 'Test Key',
  apiKeyId: 'tfk_test',
  isActive: true,
  organizationId: ORG_UUID,
};

// ── module builder ────────────────────────────────────────────────────────────

async function buildModule(
  commandBusExecute: jest.Mock = jest.fn().mockResolvedValue(mockApiKeyDto),
  queryBusExecute: jest.Mock = jest.fn().mockResolvedValue(mockApiKeyDto),
): Promise<{
  controller: ApiKeysController;
  commandBus: { execute: jest.Mock };
  queryBus: { execute: jest.Mock };
}> {
  const module: TestingModule = await Test.createTestingModule({
    controllers: [ApiKeysController],
    providers: [
      { provide: CommandBus, useValue: { execute: commandBusExecute } },
      { provide: QueryBus,   useValue: { execute: queryBusExecute   } },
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

  const controller = module.get<ApiKeysController>(ApiKeysController);
  return { controller, commandBus: { execute: commandBusExecute }, queryBus: { execute: queryBusExecute } };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('ApiKeysController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── create() (POST /) ─────────────────────────────────────────────────────────

  describe('create()', () => {
    it('should dispatch CreateApiKeyCommand with correct payload', async () => {
      // Arrange
      const commandExecute = jest.fn().mockResolvedValue({ ...mockApiKeyDto, rawKey: 'tfk_raw_secret' });
      const { controller, commandBus } = await buildModule(commandExecute);
      const dto = { name: 'My Key', permissions: ['metrics:read'], scopes: [] };
      const req = makeReq();

      // Act
      await controller.create(req, dto as any);

      // Assert
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const dispatched = commandBus.execute.mock.calls[0][0];
      expect(dispatched).toBeInstanceOf(CreateApiKeyCommand);
      expect(dispatched.name).toBe('My Key');
      expect(dispatched.organizationId).toBe(ORG_UUID);
      expect(dispatched.createdBy).toBe(USER_UUID);
    });

    it('should return the result from commandBus (raw key shown once)', async () => {
      // Arrange
      const created = { ...mockApiKeyDto, rawKey: 'tfk_raw_secret' };
      const { controller } = await buildModule(jest.fn().mockResolvedValue(created));
      const req = makeReq();

      // Act
      const result = await controller.create(req, { name: 'Key' } as any);

      // Assert
      expect(result).toEqual(created);
    });

    it('should throw BadRequestException when user has no organizationId', async () => {
      // Arrange
      const { controller } = await buildModule();
      const req = makeReq(makeUser({ organizationId: undefined }));

      // Act / Assert
      await expect(controller.create(req, { name: 'Key' } as any)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ── list() (GET /) ────────────────────────────────────────────────────────────

  describe('list()', () => {
    it('should dispatch ListApiKeysQuery with organizationId', async () => {
      // Arrange
      const queryExecute = jest.fn().mockResolvedValue({ data: [], total: 0 });
      const { controller, queryBus } = await buildModule(undefined, queryExecute);
      const req = makeReq();

      // Act
      await controller.list(req, {} as any);

      // Assert
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      const dispatched = queryBus.execute.mock.calls[0][0];
      expect(dispatched).toBeInstanceOf(ListApiKeysQuery);
      expect(dispatched.organizationId).toBe(ORG_UUID);
    });

    it('should return an empty result set when no keys exist', async () => {
      // Arrange
      const empty = { data: [], total: 0 };
      const { controller } = await buildModule(undefined, jest.fn().mockResolvedValue(empty));
      const req = makeReq();

      // Act
      const result = await controller.list(req, {} as any);

      // Assert
      expect(result).toEqual(empty);
    });

    it('should throw BadRequestException when user has no organizationId', async () => {
      // Arrange
      const { controller } = await buildModule();
      const req = makeReq(makeUser({ organizationId: undefined }));

      // Act / Assert
      await expect(controller.list(req, {} as any)).rejects.toThrow(BadRequestException);
    });
  });

  // ── get() (GET /:id) ──────────────────────────────────────────────────────────

  describe('get()', () => {
    it('should dispatch GetApiKeyQuery with correct id and organizationId', async () => {
      // Arrange
      const queryExecute = jest.fn().mockResolvedValue(mockApiKeyDto);
      const { controller, queryBus } = await buildModule(undefined, queryExecute);
      const req = makeReq();

      // Act
      await controller.get(req, KEY_UUID);

      // Assert
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      const dispatched = queryBus.execute.mock.calls[0][0];
      expect(dispatched).toBeInstanceOf(GetApiKeyQuery);
      expect(dispatched.id).toBe(KEY_UUID);
      expect(dispatched.organizationId).toBe(ORG_UUID);
    });

    it('should return the key DTO when found', async () => {
      // Arrange
      const { controller } = await buildModule(undefined, jest.fn().mockResolvedValue(mockApiKeyDto));
      const req = makeReq();

      // Act
      const result = await controller.get(req, KEY_UUID);

      // Assert
      expect(result).toEqual(mockApiKeyDto);
    });

    it('should propagate exceptions thrown by the query bus (e.g. NotFoundException)', async () => {
      // Arrange
      const { NotFoundException } = await import('@nestjs/common');
      const { controller } = await buildModule(
        undefined,
        jest.fn().mockRejectedValue(new NotFoundException('API key not found')),
      );
      const req = makeReq();

      // Act / Assert
      await expect(controller.get(req, 'missing-id')).rejects.toThrow(NotFoundException);
    });
  });

  // ── update() (PATCH /:id) ─────────────────────────────────────────────────────

  describe('update()', () => {
    it('should dispatch UpdateApiKeyCommand with correct payload', async () => {
      // Arrange
      const commandExecute = jest.fn().mockResolvedValue({ ...mockApiKeyDto, name: 'Updated Key' });
      const { controller, commandBus } = await buildModule(commandExecute);
      const req = makeReq();

      // Act
      await controller.update(req, KEY_UUID, { name: 'Updated Key' } as any);

      // Assert
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const dispatched = commandBus.execute.mock.calls[0][0];
      expect(dispatched).toBeInstanceOf(UpdateApiKeyCommand);
      expect(dispatched.id).toBe(KEY_UUID);
      expect(dispatched.organizationId).toBe(ORG_UUID);
      expect(dispatched.name).toBe('Updated Key');
    });

    it('should propagate exceptions from the command bus', async () => {
      // Arrange
      const { NotFoundException } = await import('@nestjs/common');
      const { controller } = await buildModule(
        jest.fn().mockRejectedValue(new NotFoundException('API key not found')),
      );
      const req = makeReq();

      // Act / Assert
      await expect(controller.update(req, 'missing', { name: 'x' } as any)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── delete() (DELETE /:id) ────────────────────────────────────────────────────

  describe('delete()', () => {
    it('should dispatch DeleteApiKeyCommand with correct payload', async () => {
      // Arrange
      const commandExecute = jest.fn().mockResolvedValue(undefined);
      const { controller, commandBus } = await buildModule(commandExecute);
      const req = makeReq();

      // Act
      await controller.delete(req, KEY_UUID);

      // Assert
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const dispatched = commandBus.execute.mock.calls[0][0];
      expect(dispatched).toBeInstanceOf(DeleteApiKeyCommand);
      expect(dispatched.id).toBe(KEY_UUID);
      expect(dispatched.organizationId).toBe(ORG_UUID);
      expect(dispatched.deletedBy).toBe(USER_UUID);
    });

    it('should propagate exceptions from the command bus', async () => {
      // Arrange
      const { NotFoundException } = await import('@nestjs/common');
      const { controller } = await buildModule(
        jest.fn().mockRejectedValue(new NotFoundException('API key not found')),
      );
      const req = makeReq();

      // Act / Assert
      await expect(controller.delete(req, 'missing')).rejects.toThrow(NotFoundException);
    });
  });

  // ── activate() (POST /:id/activate) ──────────────────────────────────────────

  describe('activate()', () => {
    it('should dispatch ActivateApiKeyCommand with correct payload', async () => {
      // Arrange
      const commandExecute = jest.fn().mockResolvedValue({ ...mockApiKeyDto, isActive: true });
      const { controller, commandBus } = await buildModule(commandExecute);
      const req = makeReq();

      // Act
      await controller.activate(req, KEY_UUID);

      // Assert
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const dispatched = commandBus.execute.mock.calls[0][0];
      expect(dispatched).toBeInstanceOf(ActivateApiKeyCommand);
      expect(dispatched.id).toBe(KEY_UUID);
      expect(dispatched.organizationId).toBe(ORG_UUID);
    });

    it('should return the updated key DTO after activation', async () => {
      // Arrange
      const activated = { ...mockApiKeyDto, isActive: true };
      const { controller } = await buildModule(jest.fn().mockResolvedValue(activated));
      const req = makeReq();

      // Act
      const result = await controller.activate(req, KEY_UUID);

      // Assert
      expect(result).toEqual(activated);
    });
  });

  // ── deactivate() (POST /:id/deactivate) ──────────────────────────────────────

  describe('deactivate()', () => {
    it('should dispatch DeactivateApiKeyCommand with correct payload', async () => {
      // Arrange
      const commandExecute = jest.fn().mockResolvedValue({ ...mockApiKeyDto, isActive: false });
      const { controller, commandBus } = await buildModule(commandExecute);
      const req = makeReq();

      // Act
      await controller.deactivate(req, KEY_UUID);

      // Assert
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const dispatched = commandBus.execute.mock.calls[0][0];
      expect(dispatched).toBeInstanceOf(DeactivateApiKeyCommand);
      expect(dispatched.id).toBe(KEY_UUID);
      expect(dispatched.organizationId).toBe(ORG_UUID);
    });

    it('should return the updated key DTO after deactivation', async () => {
      // Arrange
      const deactivated = { ...mockApiKeyDto, isActive: false };
      const { controller } = await buildModule(jest.fn().mockResolvedValue(deactivated));
      const req = makeReq();

      // Act
      const result = await controller.deactivate(req, KEY_UUID);

      // Assert
      expect(result).toEqual(deactivated);
    });

    it('should propagate exceptions from the command bus', async () => {
      // Arrange
      const { NotFoundException } = await import('@nestjs/common');
      const { controller } = await buildModule(
        jest.fn().mockRejectedValue(new NotFoundException('API key not found')),
      );
      const req = makeReq();

      // Act / Assert
      await expect(controller.deactivate(req, 'missing')).rejects.toThrow(NotFoundException);
    });
  });
});
