import { ConflictException } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';
import { LinkSSOIdentityHandler } from '../LinkSSOIdentity.handler';
import { LinkSSOIdentityCommand } from '../../commands/LinkSSOIdentity.command';
import { ISSOIdentityRepository } from '../../../domain/repositories/ISSOIdentityRepository';
import { SSOIdentity } from '../../../domain/aggregates/SSOIdentity';

jest.mock('uuid', () => ({ v4: () => 'fixed-uuid-1234' }));

function makeMockRepo(): jest.Mocked<ISSOIdentityRepository> {
  return {
    findByUserId: jest.fn(),
    findByProviderAndExternalId: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };
}

function makeMockEventBus(): jest.Mocked<EventBus> {
  return { publishAll: jest.fn() } as unknown as jest.Mocked<EventBus>;
}

function makeExistingIdentity(): SSOIdentity {
  return SSOIdentity.create({
    id: 'existing-id',
    userId: 'user-1',
    provider: 'google',
    externalId: 'ext-123',
    email: 'existing@example.com',
  });
}

describe('LinkSSOIdentityHandler', () => {
  let repo: jest.Mocked<ISSOIdentityRepository>;
  let eventBus: jest.Mocked<EventBus>;
  let handler: LinkSSOIdentityHandler;

  beforeEach(() => {
    repo = makeMockRepo();
    eventBus = makeMockEventBus();
    handler = new LinkSSOIdentityHandler(repo, eventBus);
  });

  it('should create and persist a new SSOIdentity when no conflict exists', async () => {
    // Arrange
    repo.findByProviderAndExternalId.mockResolvedValue(null);
    repo.save.mockResolvedValue(undefined);
    const command = new LinkSSOIdentityCommand('user-1', 'google', 'ext-123', 'u@ex.com', 'Jane');

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result).toBeInstanceOf(SSOIdentity);
    expect(result.userId).toBe('user-1');
    expect(result.provider.value).toBe('google');
    expect(result.externalId).toBe('ext-123');
    expect(result.email).toBe('u@ex.com');
    expect(result.displayName).toBe('Jane');
    expect(repo.save).toHaveBeenCalledWith(result);
  });

  it('should use a generated UUID as the identity id', async () => {
    // Arrange
    repo.findByProviderAndExternalId.mockResolvedValue(null);
    repo.save.mockResolvedValue(undefined);
    const command = new LinkSSOIdentityCommand('user-1', 'google', 'ext-123', 'u@ex.com');

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result.id).toBe('fixed-uuid-1234');
  });

  it('should throw ConflictException when identity already exists', async () => {
    // Arrange
    repo.findByProviderAndExternalId.mockResolvedValue(makeExistingIdentity());
    const command = new LinkSSOIdentityCommand('user-1', 'google', 'ext-123', 'u@ex.com');

    // Act / Assert
    await expect(handler.execute(command)).rejects.toThrow(ConflictException);
  });

  it('should not save when a ConflictException is thrown', async () => {
    // Arrange
    repo.findByProviderAndExternalId.mockResolvedValue(makeExistingIdentity());
    const command = new LinkSSOIdentityCommand('user-1', 'google', 'ext-123', 'u@ex.com');

    // Act
    await expect(handler.execute(command)).rejects.toThrow(ConflictException);

    // Assert
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('should publish uncommitted domain events via eventBus', async () => {
    // Arrange
    repo.findByProviderAndExternalId.mockResolvedValue(null);
    repo.save.mockResolvedValue(undefined);
    const command = new LinkSSOIdentityCommand('user-1', 'google', 'ext-123', 'u@ex.com');

    // Act
    await handler.execute(command);

    // Assert
    expect(eventBus.publishAll).toHaveBeenCalledTimes(1);
    const publishedEvents = (eventBus.publishAll as jest.Mock).mock.calls[0][0];
    expect(publishedEvents).toHaveLength(1);
  });

  it('should accept null displayName without errors', async () => {
    // Arrange
    repo.findByProviderAndExternalId.mockResolvedValue(null);
    repo.save.mockResolvedValue(undefined);
    const command = new LinkSSOIdentityCommand('user-1', 'google', 'ext-123', 'u@ex.com', null);

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result.displayName).toBeNull();
  });

  it('should propagate repository save errors upward', async () => {
    // Arrange
    repo.findByProviderAndExternalId.mockResolvedValue(null);
    repo.save.mockRejectedValue(new Error('Disk full'));
    const command = new LinkSSOIdentityCommand('user-1', 'google', 'ext-123', 'u@ex.com');

    // Act / Assert
    await expect(handler.execute(command)).rejects.toThrow('Disk full');
  });
});
