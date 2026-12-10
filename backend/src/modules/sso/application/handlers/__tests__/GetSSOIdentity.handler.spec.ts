import { NotFoundException } from '@nestjs/common';
import { GetSSOIdentityHandler } from '../GetSSOIdentity.handler';
import { GetSSOIdentityQuery } from '../../queries/GetSSOIdentity.query';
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

function makeIdentity(): SSOIdentity {
  return SSOIdentity.create({
    id: 'id-1',
    userId: 'user-1',
    provider: 'google',
    externalId: 'ext-123',
    email: 'user@example.com',
  });
}

describe('GetSSOIdentityHandler', () => {
  let repo: jest.Mocked<ISSOIdentityRepository>;
  let handler: GetSSOIdentityHandler;

  beforeEach(() => {
    repo = makeMockRepo();
    handler = new GetSSOIdentityHandler(repo);
  });

  it('should return the SSO identity when found by provider and externalId', async () => {
    // Arrange
    const identity = makeIdentity();
    repo.findByProviderAndExternalId.mockResolvedValue(identity);
    const query = new GetSSOIdentityQuery('google', 'ext-123');

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result).toBe(identity);
    expect(repo.findByProviderAndExternalId).toHaveBeenCalledWith('google', 'ext-123');
  });

  it('should throw NotFoundException when identity does not exist', async () => {
    // Arrange
    repo.findByProviderAndExternalId.mockResolvedValue(null);
    const query = new GetSSOIdentityQuery('github', 'missing-ext');

    // Act / Assert
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });

  it('should include provider and externalId in the NotFoundException message', async () => {
    // Arrange
    repo.findByProviderAndExternalId.mockResolvedValue(null);
    const query = new GetSSOIdentityQuery('okta', 'ext-999');

    // Act / Assert
    await expect(handler.execute(query)).rejects.toThrow(/okta/);
  });

  it('should call the repository exactly once per execute', async () => {
    // Arrange
    repo.findByProviderAndExternalId.mockResolvedValue(makeIdentity());
    const query = new GetSSOIdentityQuery('google', 'ext-123');

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.findByProviderAndExternalId).toHaveBeenCalledTimes(1);
  });

  it('should propagate repository errors upward', async () => {
    // Arrange
    repo.findByProviderAndExternalId.mockRejectedValue(new Error('DB connection lost'));
    const query = new GetSSOIdentityQuery('google', 'ext-123');

    // Act / Assert
    await expect(handler.execute(query)).rejects.toThrow('DB connection lost');
  });

  it('should forward the exact query values to the repository', async () => {
    // Arrange
    repo.findByProviderAndExternalId.mockResolvedValue(makeIdentity());
    const query = new GetSSOIdentityQuery('microsoft', 'ms-ext-42');

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.findByProviderAndExternalId).toHaveBeenCalledWith('microsoft', 'ms-ext-42');
  });
});
