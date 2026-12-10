import { SSOIdentity } from '../SSOIdentity';
import { SSOUserLinkedEvent } from '../../events/SSOUserLinked.event';

const BASE_PARAMS = {
  id: 'identity-uuid-1',
  userId: 'user-uuid-1',
  provider: 'google',
  externalId: 'ext-id-123',
  email: 'user@example.com',
};

describe('SSOIdentity', () => {
  describe('create', () => {
    it('should create an identity with all required fields', () => {
      // Arrange / Act
      const identity = SSOIdentity.create(BASE_PARAMS);

      // Assert
      expect(identity.id).toBe('identity-uuid-1');
      expect(identity.userId).toBe('user-uuid-1');
      expect(identity.provider.value).toBe('google');
      expect(identity.externalId).toBe('ext-id-123');
      expect(identity.email).toBe('user@example.com');
    });

    it('should set displayName to null when not provided', () => {
      const identity = SSOIdentity.create(BASE_PARAMS);
      expect(identity.displayName).toBeNull();
    });

    it('should set displayName when explicitly provided', () => {
      const identity = SSOIdentity.create({ ...BASE_PARAMS, displayName: 'Jane Doe' });
      expect(identity.displayName).toBe('Jane Doe');
    });

    it('should initialise createdAt and updatedAt to approximately now', () => {
      const before = new Date();
      const identity = SSOIdentity.create(BASE_PARAMS);
      const after = new Date();

      expect(identity.createdAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(identity.createdAt.getTime()).toBeLessThanOrEqual(after.getTime());
      expect(identity.updatedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    });

    it('should apply a SSOUserLinkedEvent to uncommitted events', () => {
      const identity = SSOIdentity.create(BASE_PARAMS);
      const events = identity.getUncommittedEvents();

      expect(events).toHaveLength(1);
      expect(events[0]).toBeInstanceOf(SSOUserLinkedEvent);
    });

    it('should propagate the provider string through SSOProviderId (lowercased)', () => {
      const identity = SSOIdentity.create({ ...BASE_PARAMS, provider: 'GitHub' });
      expect(identity.provider.value).toBe('github');
    });
  });

  describe('reconstitute', () => {
    it('should restore all fields without emitting domain events', () => {
      // Arrange
      const createdAt = new Date('2024-01-01T00:00:00Z');
      const updatedAt = new Date('2024-06-01T00:00:00Z');

      // Act
      const identity = SSOIdentity.reconstitute({
        ...BASE_PARAMS,
        displayName: 'John Smith',
        createdAt,
        updatedAt,
      });

      // Assert
      expect(identity.id).toBe('identity-uuid-1');
      expect(identity.displayName).toBe('John Smith');
      expect(identity.createdAt).toBe(createdAt);
      expect(identity.updatedAt).toBe(updatedAt);
    });

    it('should not apply any domain events during reconstitution', () => {
      const identity = SSOIdentity.reconstitute({
        ...BASE_PARAMS,
        displayName: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      expect(identity.getUncommittedEvents()).toHaveLength(0);
    });

    it('should reconstitute provider value as-is without transformation', () => {
      const identity = SSOIdentity.reconstitute({
        ...BASE_PARAMS,
        provider: 'OKTA',
        displayName: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // reconstitute uses SSOProviderId.reconstitute which skips normalisation
      expect(identity.provider.value).toBe('OKTA');
    });
  });

  describe('getters', () => {
    it('should expose all read-only properties via getters', () => {
      const identity = SSOIdentity.create(BASE_PARAMS);

      expect(typeof identity.id).toBe('string');
      expect(typeof identity.userId).toBe('string');
      expect(typeof identity.externalId).toBe('string');
      expect(typeof identity.email).toBe('string');
      expect(identity.createdAt).toBeInstanceOf(Date);
      expect(identity.updatedAt).toBeInstanceOf(Date);
    });
  });
});
