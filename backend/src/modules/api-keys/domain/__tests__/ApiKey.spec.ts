/**
 * Unit tests for ApiKey aggregate root.
 *
 * Covers: create(), reconstitute(), validateKey(), rotate(), revoke(),
 * activate(), deactivate(), update(), recordUsage(), isExpired(), isValid(),
 * hasPermission(), and all getters.
 */

import { ApiKey, CreateApiKeyProps } from '../aggregates/ApiKey';
import { ApiKeyCreatedEvent } from '../events/ApiKeyCreated.event';
import { ApiKeyRotatedEvent } from '../events/ApiKeyRotated.event';
import { ApiKeyRevokedEvent } from '../events/ApiKeyRevoked.event';
import { KeyPrefix, KeyPrefixType } from '../value-objects/KeyPrefix';

// ── helpers ───────────────────────────────────────────────────────────────────

function makeCreateProps(overrides: Partial<CreateApiKeyProps> = {}): CreateApiKeyProps {
  return {
    name: 'Test Key',
    keyType: 'secret',
    permissions: ['read:telemetry'],
    scopes: [],
    organizationId: 'org-abc',
    createdBy: 'user-1',
    ...overrides,
  };
}

// ── create() ─────────────────────────────────────────────────────────────────

describe('ApiKey.create()', () => {
  it('should return an ApiKey aggregate plus raw keys', () => {
    // Arrange
    const props = makeCreateProps();

    // Act
    const result = ApiKey.create(props);

    // Assert
    expect(result.apiKey).toBeInstanceOf(ApiKey);
    expect(result.rawKeyId).toBeTruthy();
    expect(result.rawKeySecret).toBeTruthy();
    expect(result.rawEncryptionKey).toBeTruthy();
  });

  it('should prefix rawKeyId with tfk_', () => {
    // Arrange / Act
    const { rawKeyId } = ApiKey.create(makeCreateProps());

    // Assert
    expect(rawKeyId.startsWith('tfk_')).toBe(true);
  });

  it('should prefix rawKeySecret with tfs_', () => {
    // Arrange / Act
    const { rawKeySecret } = ApiKey.create(makeCreateProps());

    // Assert
    expect(rawKeySecret.startsWith('tfs_')).toBe(true);
  });

  it('should set isActive to true by default', () => {
    // Arrange / Act
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Assert
    expect(apiKey.getIsActive()).toBe(true);
  });

  it('should emit exactly one ApiKeyCreatedEvent', () => {
    // Arrange / Act
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Assert
    expect(apiKey.domainEvents).toHaveLength(1);
    expect(apiKey.domainEvents[0]).toBeInstanceOf(ApiKeyCreatedEvent);
  });

  it('should store permissions on the aggregate', () => {
    // Arrange
    const props = makeCreateProps({ permissions: ['read:telemetry', 'write:telemetry'] });

    // Act
    const { apiKey } = ApiKey.create(props);

    // Assert
    expect(apiKey.getPermissions()).toEqual(['read:telemetry', 'write:telemetry']);
  });

  it('should set usageCount to 0', () => {
    // Arrange / Act
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Assert
    expect(apiKey.getUsageCount()).toBe(0);
  });

  it('should set organizationId from props', () => {
    // Arrange / Act
    const { apiKey } = ApiKey.create(makeCreateProps({ organizationId: 'org-xyz' }));

    // Assert
    expect(apiKey.getOrganizationId()).toBe('org-xyz');
  });

  it('should set createdBy from props', () => {
    // Arrange / Act
    const { apiKey } = ApiKey.create(makeCreateProps({ createdBy: 'actor-user' }));

    // Assert
    expect(apiKey.getCreatedBy()).toBe('actor-user');
  });

  it('should set rotationCount to 0', () => {
    // Arrange / Act
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Assert
    expect(apiKey.getRotationCount()).toBe(0);
  });

  it('should generate unique ids on each call', () => {
    // Arrange / Act
    const r1 = ApiKey.create(makeCreateProps());
    const r2 = ApiKey.create(makeCreateProps());

    // Assert
    expect(r1.apiKey.getId().getValue()).not.toBe(r2.apiKey.getId().getValue());
  });

  it('should set description when provided', () => {
    // Arrange / Act
    const { apiKey } = ApiKey.create(makeCreateProps({ description: 'My key desc' }));

    // Assert
    expect(apiKey.getDescription()).toBe('My key desc');
  });

  it('should set expiresAt when provided', () => {
    // Arrange
    const expiresAt = new Date(Date.now() + 86_400_000);

    // Act
    const { apiKey } = ApiKey.create(makeCreateProps({ expiresAt }));

    // Assert
    expect(apiKey.getExpiresAt()).toBe(expiresAt);
  });
});

// ── reconstitute() ────────────────────────────────────────────────────────────

describe('ApiKey.reconstitute()', () => {
  it('should NOT emit any domain events on reconstitution', () => {
    // Arrange / Act
    const apiKey = ApiKey.reconstitute({
      organizationId: 'org-1',
      name: 'Key',
      keyType: 'secret',
      apiKeySecret: 'hashed-secret',
      keyPrefix: 'tfs_',
      keyHint: 'abcd',
      isActive: true,
      permissions: [],
      scopes: [],
      usageCount: 0,
      createdBy: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      rotationCount: 0,
    });

    // Assert
    expect(apiKey.domainEvents).toHaveLength(0);
  });

  it('should restore name and organizationId', () => {
    // Arrange / Act
    const apiKey = ApiKey.reconstitute({
      organizationId: 'org-restored',
      name: 'Restored Key',
      keyType: 'standard',
      apiKeySecret: 'hash',
      keyPrefix: 'tfk_',
      keyHint: '1234',
      isActive: true,
      permissions: ['metrics:read'],
      scopes: [],
      usageCount: 5,
      createdBy: 'user-x',
      createdAt: new Date(),
      updatedAt: new Date(),
      rotationCount: 0,
    });

    // Assert
    expect(apiKey.getName()).toBe('Restored Key');
    expect(apiKey.getOrganizationId()).toBe('org-restored');
  });

  it('should restore isActive = false', () => {
    // Arrange / Act
    const apiKey = ApiKey.reconstitute({
      organizationId: 'org-1',
      name: 'Key',
      keyType: 'secret',
      apiKeySecret: 'hash',
      keyPrefix: 'tfs_',
      keyHint: 'zzzz',
      isActive: false,
      permissions: [],
      scopes: [],
      usageCount: 0,
      createdBy: 'u',
      createdAt: new Date(),
      updatedAt: new Date(),
      rotationCount: 0,
    });

    // Assert
    expect(apiKey.getIsActive()).toBe(false);
  });
});

// ── validateKey() ─────────────────────────────────────────────────────────────

describe('ApiKey.validateKey()', () => {
  it('should return true when raw secret matches stored hash', () => {
    // Arrange
    const { apiKey, rawKeySecret } = ApiKey.create(makeCreateProps());

    // Act
    const valid = apiKey.validateKey(rawKeySecret);

    // Assert
    expect(valid).toBe(true);
  });

  it('should return false when raw secret does not match stored hash', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Act
    const valid = apiKey.validateKey('tfs_wrong_secret');

    // Assert
    expect(valid).toBe(false);
  });
});

// ── rotate() ─────────────────────────────────────────────────────────────────

describe('ApiKey.rotate()', () => {
  it('should return new raw keys after rotation', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Act
    const { rawKeySecret, rawEncryptionKey } = apiKey.rotate('user-2');

    // Assert
    expect(rawKeySecret.startsWith('tfs_')).toBe(true);
    expect(rawEncryptionKey).toBeTruthy();
  });

  it('should increment rotationCount after rotate', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Act
    apiKey.rotate('user-rotator');

    // Assert
    expect(apiKey.getRotationCount()).toBe(1);
  });

  it('should emit ApiKeyRotatedEvent after rotate', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());
    apiKey.clearEvents();

    // Act
    apiKey.rotate('user-rotator');

    // Assert
    expect(apiKey.domainEvents).toHaveLength(1);
    expect(apiKey.domainEvents[0]).toBeInstanceOf(ApiKeyRotatedEvent);
  });

  it('should invalidate old key after rotation', () => {
    // Arrange
    const { apiKey, rawKeySecret: oldSecret } = ApiKey.create(makeCreateProps());

    // Act
    apiKey.rotate('user-2');

    // Assert — old secret no longer validates
    expect(apiKey.validateKey(oldSecret)).toBe(false);
  });

  it('should validate with new secret after rotation', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Act
    const { rawKeySecret: newSecret } = apiKey.rotate('user-2');

    // Assert
    expect(apiKey.validateKey(newSecret)).toBe(true);
  });
});

// ── revoke() ─────────────────────────────────────────────────────────────────

describe('ApiKey.revoke()', () => {
  it('should set isActive to false after revoke', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Act
    apiKey.revoke('user-admin');

    // Assert
    expect(apiKey.getIsActive()).toBe(false);
  });

  it('should set revokedBy and revocationReason after revoke', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Act
    apiKey.revoke('user-admin', 'Security breach');

    // Assert
    expect(apiKey.getRevokedBy()).toBe('user-admin');
    expect(apiKey.getRevocationReason()).toBe('Security breach');
  });

  it('should emit ApiKeyRevokedEvent after revoke', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());
    apiKey.clearEvents();

    // Act
    apiKey.revoke('user-admin');

    // Assert
    expect(apiKey.domainEvents).toHaveLength(1);
    expect(apiKey.domainEvents[0]).toBeInstanceOf(ApiKeyRevokedEvent);
  });

  it('should throw when revoking an already-revoked key', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());
    apiKey.revoke('user-admin');

    // Act / Assert
    expect(() => apiKey.revoke('user-admin')).toThrow('already revoked');
  });

  it('should throw when revoking a system key', () => {
    // Arrange
    const apiKey = ApiKey.reconstitute({
      organizationId: 'org-1',
      name: 'System Key',
      keyType: 'secret',
      apiKeySecret: 'hash',
      keyPrefix: 'tfs_',
      keyHint: 'zzzz',
      isSystem: true,
      isActive: true,
      permissions: [],
      scopes: [],
      usageCount: 0,
      createdBy: 'system',
      createdAt: new Date(),
      updatedAt: new Date(),
      rotationCount: 0,
    });

    // Act / Assert
    expect(() => apiKey.revoke('user-admin')).toThrow('System API keys cannot be revoked');
  });
});

// ── activate() / deactivate() ─────────────────────────────────────────────────

describe('ApiKey.activate()', () => {
  it('should set isActive to true on a revoked key', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());
    apiKey.revoke('user-1');

    // Act
    apiKey.activate();

    // Assert
    expect(apiKey.getIsActive()).toBe(true);
  });

  it('should clear revokedBy and revocationReason after activate', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());
    apiKey.revoke('user-1', 'old reason');

    // Act
    apiKey.activate();

    // Assert
    expect(apiKey.getRevokedBy()).toBeUndefined();
    expect(apiKey.getRevocationReason()).toBeUndefined();
  });

  it('should be a no-op when already active', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Act — should not throw
    apiKey.activate();

    // Assert
    expect(apiKey.getIsActive()).toBe(true);
  });
});

describe('ApiKey.deactivate()', () => {
  it('should set isActive to false', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Act
    apiKey.deactivate();

    // Assert
    expect(apiKey.getIsActive()).toBe(false);
  });

  it('should throw when deactivating a system key', () => {
    // Arrange
    const apiKey = ApiKey.reconstitute({
      organizationId: 'org-1',
      name: 'System Key',
      keyType: 'secret',
      apiKeySecret: 'hash',
      keyPrefix: 'tfs_',
      keyHint: 'zzzz',
      isSystem: true,
      isActive: true,
      permissions: [],
      scopes: [],
      usageCount: 0,
      createdBy: 'system',
      createdAt: new Date(),
      updatedAt: new Date(),
      rotationCount: 0,
    });

    // Act / Assert
    expect(() => apiKey.deactivate()).toThrow('System API keys cannot be deactivated');
  });
});

// ── update() ─────────────────────────────────────────────────────────────────

describe('ApiKey.update()', () => {
  it('should update name when provided', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Act
    apiKey.update({ name: 'New Name' });

    // Assert
    expect(apiKey.getName()).toBe('New Name');
  });

  it('should update permissions when provided', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps({ permissions: ['read:x'] }));

    // Act
    apiKey.update({ permissions: ['read:x', 'write:x'] });

    // Assert
    expect(apiKey.getPermissions()).toEqual(['read:x', 'write:x']);
  });

  it('should update rateLimit when provided', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Act
    apiKey.update({ rateLimit: 500 });

    // Assert
    expect(apiKey.getRateLimit()).toBe(500);
  });

  it('should not change name when name is undefined in update', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps({ name: 'Original' }));

    // Act
    apiKey.update({ description: 'Just description change' });

    // Assert
    expect(apiKey.getName()).toBe('Original');
  });
});

// ── recordUsage() ─────────────────────────────────────────────────────────────

describe('ApiKey.recordUsage()', () => {
  it('should increment usageCount on each call', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Act
    apiKey.recordUsage();
    apiKey.recordUsage();

    // Assert
    expect(apiKey.getUsageCount()).toBe(2);
  });

  it('should set lastUsedAt to a recent Date', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());
    const before = new Date();

    // Act
    apiKey.recordUsage('1.2.3.4');

    // Assert
    const lastUsed = apiKey.getLastUsedAt();
    expect(lastUsed).toBeInstanceOf(Date);
    expect(lastUsed!.getTime()).toBeGreaterThanOrEqual(before.getTime());
  });

  it('should set lastUsedIp when provided', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Act
    apiKey.recordUsage('10.0.0.1');

    // Assert
    expect(apiKey.getLastUsedIp()).toBe('10.0.0.1');
  });
});

// ── isExpired() / isValid() ───────────────────────────────────────────────────

describe('ApiKey.isExpired()', () => {
  it('should return false when no expiresAt is set', () => {
    // Arrange / Act
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Assert
    expect(apiKey.isExpired()).toBe(false);
  });

  it('should return false when expiresAt is in the future', () => {
    // Arrange
    const expiresAt = new Date(Date.now() + 86_400_000);
    const { apiKey } = ApiKey.create(makeCreateProps({ expiresAt }));

    // Act / Assert
    expect(apiKey.isExpired()).toBe(false);
  });

  it('should return true when expiresAt is in the past', () => {
    // Arrange
    const expiresAt = new Date(Date.now() - 1000);
    const { apiKey } = ApiKey.create(makeCreateProps({ expiresAt }));

    // Act / Assert
    expect(apiKey.isExpired()).toBe(true);
  });
});

describe('ApiKey.isValid()', () => {
  it('should return true when active and not expired', () => {
    // Arrange / Act
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Assert
    expect(apiKey.isValid()).toBe(true);
  });

  it('should return false when revoked even if not expired', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps());
    apiKey.revoke('user-1');

    // Act / Assert
    expect(apiKey.isValid()).toBe(false);
  });

  it('should return false when expired even if active', () => {
    // Arrange
    const expiresAt = new Date(Date.now() - 1000);
    const { apiKey } = ApiKey.create(makeCreateProps({ expiresAt }));

    // Act / Assert
    expect(apiKey.isValid()).toBe(false);
  });
});

// ── hasPermission() ───────────────────────────────────────────────────────────

describe('ApiKey.hasPermission()', () => {
  it('should return true for an exact permission match', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps({ permissions: ['read:metrics'] }));

    // Act / Assert
    expect(apiKey.hasPermission('read:metrics')).toBe(true);
  });

  it('should return false when permission is not in the list', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps({ permissions: ['read:metrics'] }));

    // Act / Assert
    expect(apiKey.hasPermission('write:metrics')).toBe(false);
  });

  it('should return true for wildcard * permission (grants all)', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps({ permissions: ['*'] }));

    // Act / Assert
    expect(apiKey.hasPermission('write:anything')).toBe(true);
  });

  it('should return true for hierarchical wildcard (e.g. read:*)', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps({ permissions: ['read:*'] }));

    // Act / Assert
    expect(apiKey.hasPermission('read:metrics')).toBe(true);
  });

  it('should return false when hierarchical wildcard does not match prefix', () => {
    // Arrange
    const { apiKey } = ApiKey.create(makeCreateProps({ permissions: ['read:*'] }));

    // Act / Assert
    expect(apiKey.hasPermission('write:metrics')).toBe(false);
  });
});

// ── getDisplayKey() ───────────────────────────────────────────────────────────

describe('ApiKey.getDisplayKey()', () => {
  it('should return a masked display key with prefix and hint', () => {
    // Arrange / Act
    const { apiKey } = ApiKey.create(makeCreateProps());

    // Assert
    const display = apiKey.getDisplayKey();
    expect(display).toContain('tfs_');
    expect(display).toContain('...');
  });
});
