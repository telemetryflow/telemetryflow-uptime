import { NotFoundException } from '@nestjs/common';
import { GetSSOIdentityHandler } from '../application/handlers/GetSSOIdentity.handler';
import { GetSSOIdentityQuery } from '../application/queries/GetSSOIdentity.query';
import { ListSSOIdentitiesHandler } from '../application/handlers/ListSSOIdentities.handler';
import { ListSSOIdentitiesQuery } from '../application/queries/ListSSOIdentities.query';
import { ISSOIdentityRepository } from '../domain/repositories/ISSOIdentityRepository';
import { SSOIdentity } from '../domain/aggregates/SSOIdentity';

describe('GetSSOIdentityHandler', () => {
  let handler: GetSSOIdentityHandler;
  let repo: jest.Mocked<ISSOIdentityRepository>;

  const makeIdentity = (overrides: Partial<{
    id: string;
    userId: string;
    provider: string;
    externalId: string;
  }> = {}): SSOIdentity =>
    SSOIdentity.create({
      id: overrides.id ?? 'identity-001',
      userId: overrides.userId ?? 'user-001',
      provider: overrides.provider ?? 'google',
      externalId: overrides.externalId ?? 'google-123',
      email: 'user@example.com',
      displayName: 'Test User',
    });

  beforeEach(() => {
    repo = {
      findByUserId: jest.fn(),
      findByProviderAndExternalId: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    };

    handler = new GetSSOIdentityHandler(repo);
  });

  describe('execute()', () => {
    it('should return the SSO identity when found', async () => {
      // Arrange
      const identity = makeIdentity();
      repo.findByProviderAndExternalId.mockResolvedValue(identity);
      const query = new GetSSOIdentityQuery('google', 'google-123');

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(repo.findByProviderAndExternalId).toHaveBeenCalledWith(
        'google',
        'google-123',
      );
      expect(result).toBeInstanceOf(SSOIdentity);
      expect(result.externalId).toBe('google-123');
    });

    it('should throw NotFoundException when identity does not exist', async () => {
      // Arrange
      repo.findByProviderAndExternalId.mockResolvedValue(null);
      const query = new GetSSOIdentityQuery('google', 'nonexistent-id');

      // Act / Assert
      await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException with descriptive message', async () => {
      // Arrange
      repo.findByProviderAndExternalId.mockResolvedValue(null);
      const query = new GetSSOIdentityQuery('github', 'gh-999');

      // Act / Assert
      await expect(handler.execute(query)).rejects.toThrow(
        'SSO identity not found for provider github with externalId gh-999',
      );
    });
  });
});

describe('ListSSOIdentitiesHandler', () => {
  let handler: ListSSOIdentitiesHandler;
  let repo: jest.Mocked<ISSOIdentityRepository>;

  beforeEach(() => {
    repo = {
      findByUserId: jest.fn(),
      findByProviderAndExternalId: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    };

    handler = new ListSSOIdentitiesHandler(repo);
  });

  describe('execute()', () => {
    it('should return all identities for a user', async () => {
      // Arrange
      const identities = [
        SSOIdentity.create({
          id: 'id-001',
          userId: 'user-001',
          provider: 'google',
          externalId: 'g-123',
          email: 'user@example.com',
        }),
        SSOIdentity.create({
          id: 'id-002',
          userId: 'user-001',
          provider: 'github',
          externalId: 'gh-456',
          email: 'user@example.com',
        }),
      ];
      repo.findByUserId.mockResolvedValue(identities);
      const query = new ListSSOIdentitiesQuery('user-001');

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(repo.findByUserId).toHaveBeenCalledWith('user-001');
      expect(result).toHaveLength(2);
    });

    it('should return empty array when user has no identities', async () => {
      // Arrange
      repo.findByUserId.mockResolvedValue([]);
      const query = new ListSSOIdentitiesQuery('user-with-no-sso');

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(result).toEqual([]);
    });

    it('should pass the userId to the repository without modification', async () => {
      // Arrange
      repo.findByUserId.mockResolvedValue([]);
      const userId = 'specific-user-id-123';
      const query = new ListSSOIdentitiesQuery(userId);

      // Act
      await handler.execute(query);

      // Assert
      expect(repo.findByUserId).toHaveBeenCalledWith(userId);
    });
  });
});
