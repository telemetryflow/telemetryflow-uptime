import { ConflictException } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';
import { LinkSSOIdentityHandler } from '../application/handlers/LinkSSOIdentity.handler';
import { LinkSSOIdentityCommand } from '../application/commands/LinkSSOIdentity.command';
import { ISSOIdentityRepository } from '../domain/repositories/ISSOIdentityRepository';
import { SSOIdentity } from '../domain/aggregates/SSOIdentity';

jest.mock('uuid', () => ({ v4: () => 'mocked-uuid-1234' }));

describe('LinkSSOIdentityHandler', () => {
  let handler: LinkSSOIdentityHandler;
  let repo: jest.Mocked<ISSOIdentityRepository>;
  let eventBus: jest.Mocked<EventBus>;

  const command = new LinkSSOIdentityCommand(
    'user-id-001',
    'google',
    'google-external-123',
    'jane@example.com',
    'Jane Doe',
  );

  beforeEach(() => {
    repo = {
      findByUserId: jest.fn(),
      findByProviderAndExternalId: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    };

    eventBus = {
      publishAll: jest.fn(),
    } as unknown as jest.Mocked<EventBus>;

    handler = new LinkSSOIdentityHandler(repo, eventBus);
  });

  describe('execute()', () => {
    it('should create and save a new SSO identity when none exists', async () => {
      // Arrange
      repo.findByProviderAndExternalId.mockResolvedValue(null);
      repo.save.mockResolvedValue(undefined);

      // Act
      const result = await handler.execute(command);

      // Assert
      expect(repo.findByProviderAndExternalId).toHaveBeenCalledWith(
        'google',
        'google-external-123',
      );
      expect(repo.save).toHaveBeenCalledTimes(1);
      expect(result).toBeInstanceOf(SSOIdentity);
      expect(result.userId).toBe('user-id-001');
      expect(result.provider.value).toBe('google');
      expect(result.email).toBe('jane@example.com');
    });

    it('should publish domain events after saving', async () => {
      // Arrange
      repo.findByProviderAndExternalId.mockResolvedValue(null);
      repo.save.mockResolvedValue(undefined);

      // Act
      await handler.execute(command);

      // Assert
      expect(eventBus.publishAll).toHaveBeenCalledTimes(1);
    });

    it('should throw ConflictException when identity already exists', async () => {
      // Arrange
      const existingIdentity = SSOIdentity.create({
        id: 'existing-id',
        userId: 'user-id-001',
        provider: 'google',
        externalId: 'google-external-123',
        email: 'jane@example.com',
      });
      repo.findByProviderAndExternalId.mockResolvedValue(existingIdentity);

      // Act / Assert
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
    });

    it('should not call save when a ConflictException is thrown', async () => {
      // Arrange
      const existingIdentity = SSOIdentity.create({
        id: 'existing-id',
        userId: 'user-id-001',
        provider: 'google',
        externalId: 'google-external-123',
        email: 'jane@example.com',
      });
      repo.findByProviderAndExternalId.mockResolvedValue(existingIdentity);

      // Act
      await handler.execute(command).catch(() => {});

      // Assert
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('should handle optional displayName being undefined', async () => {
      // Arrange
      const commandWithoutDisplayName = new LinkSSOIdentityCommand(
        'user-id-001',
        'github',
        'github-456',
        'user@example.com',
      );
      repo.findByProviderAndExternalId.mockResolvedValue(null);
      repo.save.mockResolvedValue(undefined);

      // Act
      const result = await handler.execute(commandWithoutDisplayName);

      // Assert
      expect(result.displayName).toBeNull();
    });
  });
});
