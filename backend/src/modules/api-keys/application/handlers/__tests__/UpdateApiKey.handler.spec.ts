/**
 * Unit tests for UpdateApiKeyHandler.
 *
 * Covers: happy path, not-found, cross-org forbidden, partial updates.
 */

import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { UpdateApiKeyHandler } from '../UpdateApiKey.handler';
import { UpdateApiKeyCommand } from '../../commands/UpdateApiKey.command';
import { KeyPrefixType } from '../../../domain/value-objects/KeyPrefix';

// ── mock aggregate builder ────────────────────────────────────────────────────

function makeApiKeyAggregate(overrides: {
  organizationId?: string;
  name?: string;
} = {}) {
  let _name = overrides.name ?? 'Original Name';

  return {
    getId: () => ({ getValue: () => 'key-uuid-1' }),
    getName: () => _name,
    getDescription: () => undefined,
    getApiKeyId: () => 'tfk_abc123',
    getDisplayKey: () => 'tfs_...abc1',
    getKeyPrefix: () => ({ getValue: () => KeyPrefixType.SECRET_ID }),
    getKeyHint: () => 'abc1',
    getKeyType: () => 'secret',
    getIsSystem: () => false,
    getPermissions: () => [],
    getScopes: () => [],
    getRateLimit: () => undefined,
    getExpiresAt: () => undefined,
    getLastUsedAt: () => undefined,
    getLastUsedIp: () => undefined,
    getUsageCount: () => 0,
    getIsActive: () => true,
    isExpired: () => false,
    getOrganizationId: () => overrides.organizationId ?? 'org-123',
    getWorkspaceId: () => undefined,
    getTenantId: () => undefined,
    getCreatedBy: () => 'user-1',
    getCreatedAt: () => new Date(),
    getUpdatedAt: () => new Date(),
    getRevokedAt: () => undefined,
    getRevokedBy: () => undefined,
    getRevocationReason: () => undefined,
    getRotatedAt: () => undefined,
    getRotatedBy: () => undefined,
    getRotationCount: () => 0,
    getMetadata: () => undefined,
    update: jest.fn().mockImplementation(({ name }: { name?: string }) => {
      if (name !== undefined) {
        _name = name;
      }
    }),
  };
}

// ── helper to build handler ───────────────────────────────────────────────────

function makeHandler(findById: jest.Mock, save: jest.Mock = jest.fn().mockResolvedValue(undefined)) {
  const mockRepo = { findById, save };
  const handler = new UpdateApiKeyHandler(mockRepo as any);
  return { handler, mockRepo };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('UpdateApiKeyHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('execute()', () => {
    it('should update the key and return a DTO', async () => {
      // Arrange
      const aggregate = makeApiKeyAggregate({ organizationId: 'org-123' });
      const { handler } = makeHandler(jest.fn().mockResolvedValue(aggregate));
      const command = new UpdateApiKeyCommand('key-uuid-1', 'org-123', 'New Name');

      // Act
      const result = await handler.execute(command);

      // Assert
      expect(aggregate.update).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'New Name' }),
      );
      expect(result.id).toBe('key-uuid-1');
    });

    it('should call repository.save after updating', async () => {
      // Arrange
      const aggregate = makeApiKeyAggregate();
      const save = jest.fn().mockResolvedValue(undefined);
      const { handler } = makeHandler(jest.fn().mockResolvedValue(aggregate), save);
      const command = new UpdateApiKeyCommand('key-uuid-1', 'org-123', 'New Name');

      // Act
      await handler.execute(command);

      // Assert
      expect(save).toHaveBeenCalledWith(aggregate);
    });

    it('should throw NotFoundException when key does not exist', async () => {
      // Arrange
      const { handler } = makeHandler(jest.fn().mockResolvedValue(null));
      const command = new UpdateApiKeyCommand('missing', 'org-123', 'Name');

      // Act / Assert
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when key belongs to a different org', async () => {
      // Arrange
      const aggregate = makeApiKeyAggregate({ organizationId: 'org-other' });
      const { handler } = makeHandler(jest.fn().mockResolvedValue(aggregate));
      const command = new UpdateApiKeyCommand('key-uuid-1', 'org-123', 'Name');

      // Act / Assert
      await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
    });

    it('should not call save when NotFoundException is thrown', async () => {
      // Arrange
      const save = jest.fn();
      const { handler } = makeHandler(jest.fn().mockResolvedValue(null), save);
      const command = new UpdateApiKeyCommand('missing', 'org-123', 'Name');

      // Act
      await handler.execute(command).catch(() => undefined);

      // Assert
      expect(save).not.toHaveBeenCalled();
    });

    it('should pass all update fields to aggregate.update', async () => {
      // Arrange
      const aggregate = makeApiKeyAggregate();
      const { handler } = makeHandler(jest.fn().mockResolvedValue(aggregate));
      const expiresAt = new Date(Date.now() + 86_400_000);
      const command = new UpdateApiKeyCommand(
        'key-uuid-1',
        'org-123',
        'Updated',
        'New desc',
        ['write:logs'],
        ['scope-a'],
        500,
        expiresAt,
      );

      // Act
      await handler.execute(command);

      // Assert
      expect(aggregate.update).toHaveBeenCalledWith({
        name: 'Updated',
        description: 'New desc',
        permissions: ['write:logs'],
        scopes: ['scope-a'],
        rateLimit: 500,
        expiresAt,
      });
    });
  });
});
