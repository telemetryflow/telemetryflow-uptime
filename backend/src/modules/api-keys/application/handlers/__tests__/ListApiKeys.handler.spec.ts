/**
 * Unit tests for ListApiKeysHandler.
 *
 * Covers: pagination math, empty results, passing filters to repository.
 */

import { ListApiKeysHandler } from '../ListApiKeys.handler';
import { ListApiKeysQuery } from '../../queries/ListApiKeys.query';
import { KeyPrefixType } from '../../../domain/value-objects/KeyPrefix';

// ── mock aggregate builder ────────────────────────────────────────────────────

function makeApiKeyAggregate(name = 'Key', orgId = 'org-123') {
  return {
    getId: () => ({ getValue: () => `key-${name}` }),
    getName: () => name,
    getDescription: () => undefined,
    getApiKeyId: () => `tfk_${name}`,
    getDisplayKey: () => `tfs_...${name.slice(0, 4)}`,
    getKeyPrefix: () => ({ getValue: () => KeyPrefixType.SECRET_ID }),
    getKeyHint: () => name.slice(0, 4),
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
    getOrganizationId: () => orgId,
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
  };
}

// ── helper to build handler ───────────────────────────────────────────────────

function makeHandler(items: ReturnType<typeof makeApiKeyAggregate>[], total: number) {
  const mockRepo = {
    findByOrganization: jest.fn().mockResolvedValue({ items, total }),
  };
  const handler = new ListApiKeysHandler(mockRepo as any);
  return { handler, mockRepo };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('ListApiKeysHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('execute()', () => {
    it('should return items mapped to DTOs', async () => {
      // Arrange
      const aggregates = [makeApiKeyAggregate('key-a'), makeApiKeyAggregate('key-b')];
      const { handler } = makeHandler(aggregates, 2);
      const query = new ListApiKeysQuery('org-123', 1, 20);

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(result.items).toHaveLength(2);
      expect(result.items[0].name).toBe('key-a');
      expect(result.items[1].name).toBe('key-b');
    });

    it('should compute totalPages correctly', async () => {
      // Arrange — 45 items, page size 20 → 3 pages
      const { handler } = makeHandler([], 45);
      const query = new ListApiKeysQuery('org-123', 1, 20);

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(result.totalPages).toBe(3);
    });

    it('should return total = 0 and items = [] when organization has no keys', async () => {
      // Arrange
      const { handler } = makeHandler([], 0);
      const query = new ListApiKeysQuery('org-empty', 1, 20);

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(result.total).toBe(0);
      expect(result.items).toHaveLength(0);
      expect(result.totalPages).toBe(0);
    });

    it('should pass organizationId and filters to the repository', async () => {
      // Arrange
      const mockRepo = {
        findByOrganization: jest.fn().mockResolvedValue({ items: [], total: 0 }),
      };
      const handler = new ListApiKeysHandler(mockRepo as any);
      const query = new ListApiKeysQuery('org-123', 2, 10, true, 'secret', 'my-key');

      // Act
      await handler.execute(query);

      // Assert
      expect(mockRepo.findByOrganization).toHaveBeenCalledWith('org-123', {
        page: 2,
        pageSize: 10,
        isActive: true,
        keyType: 'secret',
        search: 'my-key',
      });
    });

    it('should return page and pageSize from the query', async () => {
      // Arrange
      const { handler } = makeHandler([], 0);
      const query = new ListApiKeysQuery('org-123', 3, 5);

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(result.page).toBe(3);
      expect(result.pageSize).toBe(5);
    });
  });
});
