/**
 * Unit tests for DeactivateApiKeyHandler.
 *
 * Symmetric to ActivateApiKey.handler.spec.ts.
 * Covers: happy path, not-found, cross-org forbidden.
 */

import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { DeactivateApiKeyHandler } from '../DeactivateApiKey.handler';
import { DeactivateApiKeyCommand } from '../../commands/DeactivateApiKey.command';
import { KeyPrefixType } from '../../../domain/value-objects/KeyPrefix';

// ── mock aggregate builder ────────────────────────────────────────────────────

function makeApiKeyAggregate(overrides: {
  organizationId?: string;
  isActive?: boolean;
} = {}) {
  return {
    getId: () => ({ getValue: () => 'key-uuid-1' }),
    getName: () => 'My Key',
    getDescription: () => undefined,
    getApiKeyId: () => 'tfk_abc',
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
    getIsActive: () => overrides.isActive ?? true,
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
    deactivate: jest.fn(),
  };
}

// ── helper to build handler ───────────────────────────────────────────────────

function makeHandler(
  findById: jest.Mock,
  save: jest.Mock = jest.fn().mockResolvedValue(undefined),
) {
  const mockRepo = { findById, save };
  const handler = new DeactivateApiKeyHandler(mockRepo as any);
  return { handler, mockRepo };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('DeactivateApiKeyHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('execute()', () => {
    it('should call aggregate.deactivate() and save the key', async () => {
      // Arrange
      const aggregate = makeApiKeyAggregate({ organizationId: 'org-123', isActive: true });
      const save = jest.fn().mockResolvedValue(undefined);
      const { handler } = makeHandler(jest.fn().mockResolvedValue(aggregate), save);
      const command = new DeactivateApiKeyCommand('key-uuid-1', 'org-123');

      // Act
      await handler.execute(command);

      // Assert
      expect(aggregate.deactivate).toHaveBeenCalledTimes(1);
      expect(save).toHaveBeenCalledWith(aggregate);
    });

    it('should return a DTO with the correct id', async () => {
      // Arrange
      const aggregate = makeApiKeyAggregate({ organizationId: 'org-123' });
      const { handler } = makeHandler(jest.fn().mockResolvedValue(aggregate));
      const command = new DeactivateApiKeyCommand('key-uuid-1', 'org-123');

      // Act
      const result = await handler.execute(command);

      // Assert
      expect(result.id).toBe('key-uuid-1');
    });

    it('should throw NotFoundException when key is not found', async () => {
      // Arrange
      const { handler } = makeHandler(jest.fn().mockResolvedValue(null));
      const command = new DeactivateApiKeyCommand('missing-key', 'org-123');

      // Act / Assert
      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when key belongs to a different org', async () => {
      // Arrange
      const aggregate = makeApiKeyAggregate({ organizationId: 'org-other' });
      const { handler } = makeHandler(jest.fn().mockResolvedValue(aggregate));
      const command = new DeactivateApiKeyCommand('key-uuid-1', 'org-123');

      // Act / Assert
      await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
    });

    it('should not call save when NotFoundException is thrown', async () => {
      // Arrange
      const save = jest.fn();
      const { handler } = makeHandler(jest.fn().mockResolvedValue(null), save);

      // Act
      await handler.execute(new DeactivateApiKeyCommand('missing', 'org-123')).catch(() => undefined);

      // Assert
      expect(save).not.toHaveBeenCalled();
    });

    it('should not call deactivate when ForbiddenException is thrown', async () => {
      // Arrange
      const aggregate = makeApiKeyAggregate({ organizationId: 'org-other' });
      const { handler } = makeHandler(jest.fn().mockResolvedValue(aggregate));

      // Act
      await handler.execute(new DeactivateApiKeyCommand('key-uuid-1', 'org-123')).catch(() => undefined);

      // Assert
      expect(aggregate.deactivate).not.toHaveBeenCalled();
    });
  });
});
