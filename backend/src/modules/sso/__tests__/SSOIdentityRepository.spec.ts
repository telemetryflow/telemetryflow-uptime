import { ISSOIdentityRepository } from '../domain/repositories/ISSOIdentityRepository';
import { SSOIdentity } from '../domain/aggregates/SSOIdentity';

describe('ISSOIdentityRepository contract', () => {
  let repo: jest.Mocked<ISSOIdentityRepository>;

  const userId = '550e8400-e29b-41d4-a716-446655440002';
  const identityId = '550e8400-e29b-41d4-a716-446655440001';

  const makeIdentity = (overrides: Partial<{
    id: string;
    userId: string;
    provider: string;
    externalId: string;
    email: string;
    displayName: string | null;
  }> = {}): SSOIdentity => {
    return SSOIdentity.create({
      id: overrides.id ?? identityId,
      userId: overrides.userId ?? userId,
      provider: overrides.provider ?? 'google',
      externalId: overrides.externalId ?? 'google-user-123',
      email: overrides.email ?? 'user@example.com',
      displayName: overrides.displayName ?? 'Jane Doe',
    });
  };

  beforeEach(() => {
    repo = {
      findByUserId: jest.fn(),
      findByProviderAndExternalId: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    };
  });

  describe('findByUserId()', () => {
    it('should return identities for a given userId', async () => {
      // Arrange
      const identity = makeIdentity();
      repo.findByUserId.mockResolvedValue([identity]);

      // Act
      const result = await repo.findByUserId(userId);

      // Assert
      expect(repo.findByUserId).toHaveBeenCalledWith(userId);
      expect(result).toHaveLength(1);
      expect(result[0].userId).toBe(userId);
    });

    it('should return empty array when no identities found', async () => {
      // Arrange
      repo.findByUserId.mockResolvedValue([]);

      // Act
      const result = await repo.findByUserId('non-existent-user');

      // Assert
      expect(result).toEqual([]);
    });

    it('should return multiple identities for a user with multiple providers', async () => {
      // Arrange
      const googleIdentity = makeIdentity({ provider: 'google', externalId: 'g-123' });
      const githubIdentity = makeIdentity({
        id: '550e8400-e29b-41d4-a716-446655440003',
        provider: 'github',
        externalId: 'gh-456',
      });
      repo.findByUserId.mockResolvedValue([googleIdentity, githubIdentity]);

      // Act
      const result = await repo.findByUserId(userId);

      // Assert
      expect(result).toHaveLength(2);
    });
  });

  describe('findByProviderAndExternalId()', () => {
    it('should return identity when provider and externalId match', async () => {
      // Arrange
      const identity = makeIdentity();
      repo.findByProviderAndExternalId.mockResolvedValue(identity);

      // Act
      const result = await repo.findByProviderAndExternalId('google', 'google-user-123');

      // Assert
      expect(repo.findByProviderAndExternalId).toHaveBeenCalledWith(
        'google',
        'google-user-123',
      );
      expect(result).not.toBeNull();
      expect(result!.externalId).toBe('google-user-123');
    });

    it('should return null when no match found', async () => {
      // Arrange
      repo.findByProviderAndExternalId.mockResolvedValue(null);

      // Act
      const result = await repo.findByProviderAndExternalId(
        'google',
        'non-existent-id',
      );

      // Assert
      expect(result).toBeNull();
    });
  });

  describe('save()', () => {
    it('should call save with the identity', async () => {
      // Arrange
      const identity = makeIdentity();
      repo.save.mockResolvedValue(undefined);

      // Act
      await repo.save(identity);

      // Assert
      expect(repo.save).toHaveBeenCalledWith(identity);
      expect(repo.save).toHaveBeenCalledTimes(1);
    });
  });

  describe('delete()', () => {
    it('should call delete with the identity id', async () => {
      // Arrange
      repo.delete.mockResolvedValue(undefined);

      // Act
      await repo.delete(identityId);

      // Assert
      expect(repo.delete).toHaveBeenCalledWith(identityId);
      expect(repo.delete).toHaveBeenCalledTimes(1);
    });
  });
});
