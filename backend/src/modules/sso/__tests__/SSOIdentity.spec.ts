import { SSOIdentity } from '../domain/aggregates/SSOIdentity';
import { SSOUserLinkedEvent } from '../domain/events/SSOUserLinked.event';

describe('SSOIdentity', () => {
  const validParams = {
    id: '550e8400-e29b-41d4-a716-446655440001',
    userId: '550e8400-e29b-41d4-a716-446655440002',
    provider: 'google',
    externalId: 'google-user-123',
    email: 'user@example.com',
    displayName: 'Jane Doe',
  };

  describe('create()', () => {
    it('should create a new SSOIdentity with correct fields', () => {
      // Arrange / Act
      const identity = SSOIdentity.create(validParams);

      // Assert
      expect(identity.id).toBe(validParams.id);
      expect(identity.userId).toBe(validParams.userId);
      expect(identity.provider.value).toBe('google');
      expect(identity.externalId).toBe(validParams.externalId);
      expect(identity.email).toBe(validParams.email);
      expect(identity.displayName).toBe(validParams.displayName);
    });

    it('should emit a SSOUserLinkedEvent on create', () => {
      // Arrange / Act
      const identity = SSOIdentity.create(validParams);
      const events = identity.getUncommittedEvents();

      // Assert
      expect(events).toHaveLength(1);
      expect(events[0]).toBeInstanceOf(SSOUserLinkedEvent);
    });

    it('should include correct data in SSOUserLinkedEvent', () => {
      // Arrange / Act
      const identity = SSOIdentity.create(validParams);
      const event = identity.getUncommittedEvents()[0] as SSOUserLinkedEvent;

      // Assert
      expect(event.identityId).toBe(validParams.id);
      expect(event.userId).toBe(validParams.userId);
      expect(event.provider).toBe('google');
      expect(event.externalId).toBe(validParams.externalId);
    });

    it('should set displayName to null when not provided', () => {
      // Arrange
      const { displayName: _omit, ...paramsWithoutDisplayName } = validParams;

      // Act
      const identity = SSOIdentity.create(paramsWithoutDisplayName);

      // Assert
      expect(identity.displayName).toBeNull();
    });

    it('should normalise provider name to lowercase via SSOProviderId', () => {
      // Arrange / Act
      const identity = SSOIdentity.create({ ...validParams, provider: 'GitHub' });

      // Assert
      expect(identity.provider.value).toBe('github');
    });

    it('should throw when provider name is empty', () => {
      // Arrange / Act / Assert
      expect(() =>
        SSOIdentity.create({ ...validParams, provider: '' }),
      ).toThrow('SSO provider ID cannot be empty');
    });
  });

  describe('reconstitute()', () => {
    it('should reconstitute without emitting domain events', () => {
      // Arrange
      const now = new Date();
      const params = {
        ...validParams,
        displayName: 'Jane Doe',
        createdAt: now,
        updatedAt: now,
      };

      // Act
      const identity = SSOIdentity.reconstitute(params);

      // Assert
      expect(identity.getUncommittedEvents()).toHaveLength(0);
    });

    it('should preserve all fields on reconstitute', () => {
      // Arrange
      const createdAt = new Date('2026-01-01T00:00:00.000Z');
      const updatedAt = new Date('2026-06-01T00:00:00.000Z');

      // Act
      const identity = SSOIdentity.reconstitute({
        ...validParams,
        displayName: 'Jane Doe',
        createdAt,
        updatedAt,
      });

      // Assert
      expect(identity.id).toBe(validParams.id);
      expect(identity.userId).toBe(validParams.userId);
      expect(identity.email).toBe(validParams.email);
      expect(identity.createdAt).toBe(createdAt);
      expect(identity.updatedAt).toBe(updatedAt);
    });

    it('should preserve null displayName on reconstitute', () => {
      // Arrange
      const now = new Date();

      // Act
      const identity = SSOIdentity.reconstitute({
        ...validParams,
        displayName: null,
        createdAt: now,
        updatedAt: now,
      });

      // Assert
      expect(identity.displayName).toBeNull();
    });
  });

  describe('getters', () => {
    it('should expose id as string', () => {
      const identity = SSOIdentity.create(validParams);
      expect(typeof identity.id).toBe('string');
    });

    it('should expose createdAt and updatedAt as Date', () => {
      const identity = SSOIdentity.create(validParams);
      expect(identity.createdAt).toBeInstanceOf(Date);
      expect(identity.updatedAt).toBeInstanceOf(Date);
    });
  });
});
