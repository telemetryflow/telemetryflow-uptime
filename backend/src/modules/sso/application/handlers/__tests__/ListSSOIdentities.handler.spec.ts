import { ListSSOIdentitiesHandler } from '../ListSSOIdentities.handler';
import { ListSSOIdentitiesQuery } from '../../queries/ListSSOIdentities.query';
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

function makeIdentity(id: string, provider: string): SSOIdentity {
  return SSOIdentity.reconstitute({
    id,
    userId: 'user-1',
    provider,
    externalId: `ext-${id}`,
    email: 'user@example.com',
    displayName: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

describe('ListSSOIdentitiesHandler', () => {
  let repo: jest.Mocked<ISSOIdentityRepository>;
  let handler: ListSSOIdentitiesHandler;

  beforeEach(() => {
    repo = makeMockRepo();
    handler = new ListSSOIdentitiesHandler(repo);
  });

  it('should return all identities for a given userId', async () => {
    // Arrange
    const identities = [
      makeIdentity('id-1', 'google'),
      makeIdentity('id-2', 'github'),
    ];
    repo.findByUserId.mockResolvedValue(identities);
    const query = new ListSSOIdentitiesQuery('user-1');

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result).toHaveLength(2);
    expect(result[0]).toBe(identities[0]);
    expect(result[1]).toBe(identities[1]);
  });

  it('should return an empty array when user has no linked identities', async () => {
    // Arrange
    repo.findByUserId.mockResolvedValue([]);
    const query = new ListSSOIdentitiesQuery('user-with-no-identities');

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result).toEqual([]);
  });

  it('should call the repository with the userId from the query', async () => {
    // Arrange
    repo.findByUserId.mockResolvedValue([]);
    const query = new ListSSOIdentitiesQuery('user-42');

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.findByUserId).toHaveBeenCalledWith('user-42');
    expect(repo.findByUserId).toHaveBeenCalledTimes(1);
  });

  it('should return a single-element array when exactly one identity exists', async () => {
    // Arrange
    const identity = makeIdentity('id-1', 'google');
    repo.findByUserId.mockResolvedValue([identity]);
    const query = new ListSSOIdentitiesQuery('user-1');

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result).toHaveLength(1);
    expect(result[0].provider.value).toBe('google');
  });

  it('should propagate repository errors upward', async () => {
    // Arrange
    repo.findByUserId.mockRejectedValue(new Error('Connection timeout'));
    const query = new ListSSOIdentitiesQuery('user-1');

    // Act / Assert
    await expect(handler.execute(query)).rejects.toThrow('Connection timeout');
  });

  it('should not call any write methods on the repository', async () => {
    // Arrange
    repo.findByUserId.mockResolvedValue([]);
    const query = new ListSSOIdentitiesQuery('user-1');

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.save).not.toHaveBeenCalled();
    expect(repo.delete).not.toHaveBeenCalled();
    expect(repo.findByProviderAndExternalId).not.toHaveBeenCalled();
  });
});
