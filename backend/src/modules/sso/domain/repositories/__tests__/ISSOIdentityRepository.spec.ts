import { ISSOIdentityRepository } from '../ISSOIdentityRepository';
import { SSOIdentity } from '../../aggregates/SSOIdentity';

/**
 * These tests verify that a concrete mock satisfies the ISSOIdentityRepository
 * contract. They document the expected method signatures and return types
 * without coupling to any infrastructure implementation.
 */

function makeMockRepo(): ISSOIdentityRepository {
  return {
    findByUserId: jest.fn(),
    findByProviderAndExternalId: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };
}

function makeIdentity(): SSOIdentity {
  return SSOIdentity.create({
    id: 'id-1',
    userId: 'user-1',
    provider: 'google',
    externalId: 'ext-1',
    email: 'u@example.com',
  });
}

describe('ISSOIdentityRepository (contract)', () => {
  let repo: ISSOIdentityRepository;

  beforeEach(() => {
    repo = makeMockRepo();
  });

  describe('findByUserId', () => {
    it('should return an array of SSOIdentity for a given userId', async () => {
      // Arrange
      const identity = makeIdentity();
      (repo.findByUserId as jest.Mock).mockResolvedValue([identity]);

      // Act
      const result = await repo.findByUserId('user-1');

      // Assert
      expect(result).toHaveLength(1);
      expect(result[0]).toBe(identity);
      expect(repo.findByUserId).toHaveBeenCalledWith('user-1');
    });

    it('should return an empty array when no identities exist for userId', async () => {
      (repo.findByUserId as jest.Mock).mockResolvedValue([]);
      const result = await repo.findByUserId('unknown-user');
      expect(result).toEqual([]);
    });
  });

  describe('findByProviderAndExternalId', () => {
    it('should return the matching SSOIdentity when found', async () => {
      // Arrange
      const identity = makeIdentity();
      (repo.findByProviderAndExternalId as jest.Mock).mockResolvedValue(identity);

      // Act
      const result = await repo.findByProviderAndExternalId('google', 'ext-1');

      // Assert
      expect(result).toBe(identity);
      expect(repo.findByProviderAndExternalId).toHaveBeenCalledWith('google', 'ext-1');
    });

    it('should return null when no match exists', async () => {
      (repo.findByProviderAndExternalId as jest.Mock).mockResolvedValue(null);
      const result = await repo.findByProviderAndExternalId('github', 'nonexistent');
      expect(result).toBeNull();
    });
  });

  describe('save', () => {
    it('should call save with the given identity and resolve void', async () => {
      // Arrange
      const identity = makeIdentity();
      (repo.save as jest.Mock).mockResolvedValue(undefined);

      // Act
      await repo.save(identity);

      // Assert
      expect(repo.save).toHaveBeenCalledWith(identity);
    });
  });

  describe('delete', () => {
    it('should call delete with the given id and resolve void', async () => {
      // Arrange
      (repo.delete as jest.Mock).mockResolvedValue(undefined);

      // Act
      await repo.delete('id-1');

      // Assert
      expect(repo.delete).toHaveBeenCalledWith('id-1');
    });
  });
});
