import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { UnlinkSSOIdentityHandler } from '../UnlinkSSOIdentity.handler';
import { UnlinkSSOIdentityCommand } from '../../commands/UnlinkSSOIdentity.command';
import { ISSOIdentityRepository } from '../../../domain/repositories/ISSOIdentityRepository';
import { SSOIdentity } from '../../../domain/aggregates/SSOIdentity';

function makeMockRepo(): jest.Mocked<ISSOIdentityRepository> {
  return {
    findByUserId: jest.fn(),
    findByProviderAndExternalId: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };
}

function makeIdentity(overrides: { id?: string; userId?: string } = {}): SSOIdentity {
  return SSOIdentity.reconstitute({
    id: overrides.id ?? 'identity-1',
    userId: overrides.userId ?? 'user-1',
    provider: 'google',
    externalId: 'ext-123',
    email: 'user@example.com',
    displayName: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

describe('UnlinkSSOIdentityHandler', () => {
  let repo: jest.Mocked<ISSOIdentityRepository>;
  let handler: UnlinkSSOIdentityHandler;

  beforeEach(() => {
    repo = makeMockRepo();
    handler = new UnlinkSSOIdentityHandler(repo);
  });

  it('should delete the identity when it belongs to the requesting user', async () => {
    // Arrange
    const identity = makeIdentity({ id: 'identity-1', userId: 'user-1' });
    repo.findByUserId.mockResolvedValue([identity]);
    repo.delete.mockResolvedValue(undefined);
    const command = new UnlinkSSOIdentityCommand('identity-1', 'user-1');

    // Act
    await handler.execute(command);

    // Assert
    expect(repo.delete).toHaveBeenCalledWith('identity-1');
  });

  it('should throw NotFoundException when the identity is not found among user identities', async () => {
    // Arrange
    repo.findByUserId.mockResolvedValue([]);
    const command = new UnlinkSSOIdentityCommand('nonexistent-id', 'user-1');

    // Act / Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException when the identity belongs to a different user', async () => {
    // Arrange — identity exists in the DB but for a different user; findByUserId
    // scopes by userId, so an identity owned by another user won't appear
    repo.findByUserId.mockResolvedValue([]);
    const command = new UnlinkSSOIdentityCommand('identity-1', 'user-99');

    // Act / Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it('should not call delete when NotFoundException is raised', async () => {
    // Arrange
    repo.findByUserId.mockResolvedValue([]);
    const command = new UnlinkSSOIdentityCommand('no-such-id', 'user-1');

    // Act
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);

    // Assert
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('should look up identities by the userId from the command', async () => {
    // Arrange
    const identity = makeIdentity({ id: 'identity-1', userId: 'user-1' });
    repo.findByUserId.mockResolvedValue([identity]);
    repo.delete.mockResolvedValue(undefined);
    const command = new UnlinkSSOIdentityCommand('identity-1', 'user-1');

    // Act
    await handler.execute(command);

    // Assert
    expect(repo.findByUserId).toHaveBeenCalledWith('user-1');
  });

  it('should resolve correctly when user has multiple identities and target is among them', async () => {
    // Arrange
    const target = makeIdentity({ id: 'identity-2', userId: 'user-1' });
    const other = makeIdentity({ id: 'identity-3', userId: 'user-1' });
    repo.findByUserId.mockResolvedValue([target, other]);
    repo.delete.mockResolvedValue(undefined);
    const command = new UnlinkSSOIdentityCommand('identity-2', 'user-1');

    // Act
    await handler.execute(command);

    // Assert
    expect(repo.delete).toHaveBeenCalledWith('identity-2');
  });

  it('should propagate repository delete errors upward', async () => {
    // Arrange
    const identity = makeIdentity({ id: 'identity-1', userId: 'user-1' });
    repo.findByUserId.mockResolvedValue([identity]);
    repo.delete.mockRejectedValue(new Error('FK constraint'));
    const command = new UnlinkSSOIdentityCommand('identity-1', 'user-1');

    // Act / Assert
    await expect(handler.execute(command)).rejects.toThrow('FK constraint');
  });
});
