/**
 * Unit tests for GetApiKeyHandler.
 *
 * Covers: happy path, not-found, cross-org access (ForbiddenException).
 */

import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { GetApiKeyHandler } from '../GetApiKey.handler';
import { GetApiKeyQuery } from '../../queries/GetApiKey.query';
import { KeyPrefixType } from '../../../domain/value-objects/KeyPrefix';

// ── mock aggregate builder ────────────────────────────────────────────────────

function makeApiKeyAggregate(overrides: {
  organizationId?: string;
  isActive?: boolean;
  isExpired?: boolean;
} = {}) {
  return {
    getId: () => ({ getValue: () => 'key-uuid-abc' }),
    getName: () => 'Test Key',
    getDescription: () => undefined,
    getApiKeyId: () => 'tfk_abc123',
    getDisplayKey: () => 'tfs_...abc1',
    getKeyPrefix: () => ({ getValue: () => KeyPrefixType.SECRET_ID }),
    getKeyHint: () => 'abc1',
    getKeyType: () => 'secret',
    getIsSystem: () => false,
    getPermissions: () => ['read:telemetry'],
    getScopes: () => [],
    getRateLimit: () => undefined,
    getExpiresAt: () => undefined,
    getLastUsedAt: () => undefined,
    getLastUsedIp: () => undefined,
    getUsageCount: () => 0,
    getIsActive: () => overrides.isActive ?? true,
    isExpired: () => overrides.isExpired ?? false,
    getOrganizationId: () => overrides.organizationId ?? 'org-123',
    getWorkspaceId: () => undefined,
    getTenantId: () => undefined,
    getCreatedBy: () => 'user-1',
    getCreatedAt: () => new Date('2025-01-01T00:00:00Z'),
    getUpdatedAt: () => new Date('2025-01-01T00:00:00Z'),
    getRevokedAt: () => undefined,
    getRevokedBy: () => undefined,
    getRevocationReason: () => undefined,
    getRotatedAt: () => undefined,
    getRotatedBy: () => undefined,
    getRotationCount: () => 0,
    getMetadata: () => undefined,
  };
}

// ── helper to build handler ───────────────────────────────────────────────────

function makeHandler(repoOverrides: { findById?: jest.Mock } = {}) {
  const mockRepo = {
    findById: repoOverrides.findById ?? jest.fn().mockResolvedValue(null),
  };
  const handler = new GetApiKeyHandler(mockRepo as any);
  return { handler, mockRepo };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('GetApiKeyHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('execute()', () => {
    it('should return a DTO when the key exists and belongs to the org', async () => {
      // Arrange
      const aggregate = makeApiKeyAggregate({ organizationId: 'org-123' });
      const { handler } = makeHandler({
        findById: jest.fn().mockResolvedValue(aggregate),
      });
      const query = new GetApiKeyQuery('key-uuid-abc', 'org-123');

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(result.id).toBe('key-uuid-abc');
      expect(result.name).toBe('Test Key');
      expect(result.organizationId).toBe('org-123');
    });

    it('should throw NotFoundException when key is not found', async () => {
      // Arrange
      const { handler } = makeHandler({
        findById: jest.fn().mockResolvedValue(null),
      });
      const query = new GetApiKeyQuery('missing-key', 'org-123');

      // Act / Assert
      await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when key belongs to a different organization', async () => {
      // Arrange
      const aggregate = makeApiKeyAggregate({ organizationId: 'org-other' });
      const { handler } = makeHandler({
        findById: jest.fn().mockResolvedValue(aggregate),
      });
      const query = new GetApiKeyQuery('key-uuid-abc', 'org-123');

      // Act / Assert
      await expect(handler.execute(query)).rejects.toThrow(ForbiddenException);
    });

    it('should call repository.findById with the correct key id', async () => {
      // Arrange
      const aggregate = makeApiKeyAggregate();
      const findById = jest.fn().mockResolvedValue(aggregate);
      const { handler } = makeHandler({ findById });
      const query = new GetApiKeyQuery('key-uuid-abc', 'org-123');

      // Act
      await handler.execute(query);

      // Assert
      expect(findById).toHaveBeenCalledWith('key-uuid-abc');
    });

    it('should return isExpired=false when key is not expired', async () => {
      // Arrange
      const aggregate = makeApiKeyAggregate({ isExpired: false });
      const { handler } = makeHandler({
        findById: jest.fn().mockResolvedValue(aggregate),
      });

      // Act
      const result = await handler.execute(new GetApiKeyQuery('key-uuid-abc', 'org-123'));

      // Assert
      expect(result.isExpired).toBe(false);
    });
  });
});
