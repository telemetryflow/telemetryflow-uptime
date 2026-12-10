import { RumApp } from '../aggregates/RumApp';
import { RumAppId } from '../value-objects/RumAppId';
import { PublicKey } from '../value-objects/PublicKey';
import { RumAppCreatedEvent } from '../events/RumAppCreated.event';
import { RumAppRotatedEvent } from '../events/RumAppRotated.event';
import { RumAppDeactivatedEvent } from '../events/RumAppDeactivated.event';

const ORG = '11111111-1111-1111-1111-111111111111';
const USER = '22222222-2222-2222-2222-222222222222';

describe('RumApp', () => {
  describe('create', () => {
    it('creates an active app with a generated public key and a created event', () => {
      // Act
      const app = RumApp.create({
        organizationId: ORG,
        name: 'My Web App',
        origins: ['http://localhost:*'],
        createdBy: USER,
      });

      // Assert
      expect(app.getOrganizationId()).toBe(ORG);
      expect(app.getName()).toBe('My Web App');
      expect(app.getIsActive()).toBe(true);
      expect(app.getSamplingHeadRate()).toBe(1.0);
      expect(app.getPublicKey().getValue().startsWith(PublicKey.PREFIX)).toBe(true);
      expect(app.getOriginAllowlist().toArray()).toEqual(['http://localhost:*']);
      expect(app.getCreatedBy()).toBe(USER);

      const events = app.domainEvents;
      expect(events).toHaveLength(1);
      expect(events[0]).toBeInstanceOf(RumAppCreatedEvent);
      expect((events[0] as RumAppCreatedEvent).organizationId).toBe(ORG);
    });

    it('trims the name and defaults sampling rate to 1', () => {
      // Act
      const app = RumApp.create({ organizationId: ORG, name: '  Trimmed  ' });

      // Assert
      expect(app.getName()).toBe('Trimmed');
      expect(app.getSamplingHeadRate()).toBe(1);
    });

    it('rejects an empty name', () => {
      // Act / Assert
      expect(() => RumApp.create({ organizationId: ORG, name: '   ' })).toThrow(
        /name is required/,
      );
    });

    it('rejects a sampling rate outside 0..1', () => {
      // Act / Assert
      expect(() =>
        RumApp.create({ organizationId: ORG, name: 'x', samplingHeadRate: 1.5 }),
      ).toThrow(/samplingHeadRate/);
      expect(() =>
        RumApp.create({ organizationId: ORG, name: 'x', samplingHeadRate: -0.1 }),
      ).toThrow(/samplingHeadRate/);
    });
  });

  describe('reconstitute', () => {
    it('rebuilds state without emitting events', () => {
      // Arrange
      const id = RumAppId.create();
      const created = new Date('2026-01-01T00:00:00.000Z');

      // Act
      const app = RumApp.reconstitute({
        id,
        organizationId: ORG,
        name: 'Restored',
        publicKey: `${PublicKey.PREFIX}0011223344556677`,
        originAllowlist: ['https://app.example.com'],
        samplingHeadRate: 0.5,
        isActive: true,
        createdBy: USER,
        createdAt: created,
        updatedAt: created,
      });

      // Assert
      expect(app.getId().equals(id)).toBe(true);
      expect(app.getSamplingHeadRate()).toBe(0.5);
      expect(app.domainEvents).toHaveLength(0);
      expect(app.isDeleted()).toBe(false);
    });
  });

  describe('update', () => {
    it('applies partial changes and bumps updatedAt', () => {
      // Arrange
      const app = RumApp.create({ organizationId: ORG, name: 'Before' });
      const originalUpdatedAt = app.getUpdatedAt().getTime();

      // Act
      app.update({ name: 'After', origins: ['https://x.example.com'], samplingHeadRate: 0.25 });

      // Assert
      expect(app.getName()).toBe('After');
      expect(app.getOriginAllowlist().toArray()).toEqual(['https://x.example.com']);
      expect(app.getSamplingHeadRate()).toBe(0.25);
      expect(app.getUpdatedAt().getTime()).toBeGreaterThanOrEqual(originalUpdatedAt);
    });

    it('rejects an invalid sampling rate on update', () => {
      // Arrange
      const app = RumApp.create({ organizationId: ORG, name: 'x' });

      // Act / Assert
      expect(() => app.update({ samplingHeadRate: 2 })).toThrow(/samplingHeadRate/);
    });
  });

  describe('rotateKey', () => {
    it('replaces the public key and emits a rotated event', () => {
      // Arrange
      const app = RumApp.create({ organizationId: ORG, name: 'x' });
      app.clearEvents();
      const previous = app.getPublicKey().getValue();

      // Act
      const next = app.rotateKey(USER);

      // Assert
      expect(next).not.toBe(previous);
      expect(app.getPublicKey().getValue()).toBe(next);
      const events = app.domainEvents;
      expect(events).toHaveLength(1);
      expect(events[0]).toBeInstanceOf(RumAppRotatedEvent);
      expect((events[0] as RumAppRotatedEvent).previousPublicKey).toBe(previous);
      expect((events[0] as RumAppRotatedEvent).newPublicKey).toBe(next);
    });
  });

  describe('deactivate / activate', () => {
    it('deactivates once and emits a deactivated event', () => {
      // Arrange
      const app = RumApp.create({ organizationId: ORG, name: 'x' });
      app.clearEvents();

      // Act
      app.deactivate(USER);

      // Assert
      expect(app.getIsActive()).toBe(false);
      expect(app.domainEvents).toHaveLength(1);
      expect(app.domainEvents[0]).toBeInstanceOf(RumAppDeactivatedEvent);
    });

    it('is a no-op (no event) when already inactive', () => {
      // Arrange
      const app = RumApp.create({ organizationId: ORG, name: 'x' });
      app.deactivate();
      app.clearEvents();

      // Act
      app.deactivate();

      // Assert
      expect(app.domainEvents).toHaveLength(0);
    });

    it('reactivates an inactive app', () => {
      // Arrange
      const app = RumApp.create({ organizationId: ORG, name: 'x' });
      app.deactivate();

      // Act
      app.activate();

      // Assert
      expect(app.getIsActive()).toBe(true);
    });

    it('activate is a no-op when already active', () => {
      // Arrange
      const app = RumApp.create({ organizationId: ORG, name: 'x' });
      const before = app.getUpdatedAt().getTime();

      // Act
      app.activate();

      // Assert
      expect(app.getIsActive()).toBe(true);
      expect(app.getUpdatedAt().getTime()).toBe(before);
    });
  });

  describe('getters', () => {
    it('exposes all persisted fields via getters', () => {
      // Arrange
      const id = RumAppId.create();
      const created = new Date('2026-02-02T00:00:00.000Z');
      const app = RumApp.reconstitute({
        id,
        organizationId: ORG,
        name: 'Getters',
        publicKey: `${PublicKey.PREFIX}00112233445566778899aabbccddeeff`,
        originAllowlist: ['https://g.example.com'],
        samplingHeadRate: 0.75,
        isActive: true,
        createdBy: USER,
        createdAt: created,
        updatedAt: created,
        deletedAt: undefined,
      });

      // Assert
      expect(app.getId()).toBe(id);
      expect(app.getOrganizationId()).toBe(ORG);
      expect(app.getName()).toBe('Getters');
      expect(app.getPublicKey().getValue()).toContain(PublicKey.PREFIX);
      expect(app.getOriginAllowlist().size).toBe(1);
      expect(app.getSamplingHeadRate()).toBe(0.75);
      expect(app.getIsActive()).toBe(true);
      expect(app.getCreatedBy()).toBe(USER);
      expect(app.getCreatedAt()).toBe(created);
      expect(app.getUpdatedAt()).toBe(created);
      expect(app.getDeletedAt()).toBeUndefined();
    });
  });

  describe('softDelete / acceptsOrigin', () => {
    it('marks the app deleted and inactive', () => {
      // Arrange
      const app = RumApp.create({ organizationId: ORG, name: 'x' });

      // Act
      app.softDelete();

      // Assert
      expect(app.isDeleted()).toBe(true);
      expect(app.getIsActive()).toBe(false);
      expect(app.getDeletedAt()).toBeInstanceOf(Date);
    });

    it('accepts an allowlisted origin only while active', () => {
      // Arrange
      const app = RumApp.create({
        organizationId: ORG,
        name: 'x',
        origins: ['http://localhost:*'],
      });

      // Act / Assert
      expect(app.acceptsOrigin('http://localhost:3100')).toBe(true);
      expect(app.acceptsOrigin('https://evil.com')).toBe(false);

      app.deactivate();
      expect(app.acceptsOrigin('http://localhost:3100')).toBe(false);
    });
  });
});
