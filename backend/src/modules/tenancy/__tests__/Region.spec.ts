import { Region } from '../domain/aggregates/Region';
import { RegionId } from '../domain/value-objects/RegionId';
import { RegionCreatedEvent } from '../domain/events/RegionCreated.event';

describe('Region', () => {
  const NAME = 'US East';
  const CODE = 'us-east-1';
  const DESCRIPTION = 'United States East Coast region';

  // ── create() ────────────────────────────────────────────────────────────────

  describe('create()', () => {
    it('should emit exactly one RegionCreated domain event', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      const events = region.getUncommittedEvents();
      expect(events).toHaveLength(1);
      expect(events[0]).toBeInstanceOf(RegionCreatedEvent);
    });

    it('should populate event fields with correct name and code', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      const event = region.getUncommittedEvents()[0] as RegionCreatedEvent;
      expect(event.name).toBe(NAME);
      expect(event.code).toBe(CODE);
    });

    it('should set name correctly', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      expect(region.getName()).toBe(NAME);
    });

    it('should set code correctly', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      expect(region.getCode()).toBe(CODE);
    });

    it('should set description correctly', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      expect(region.getDescription()).toBe(DESCRIPTION);
    });

    it('should default isActive to true', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      expect(region.getIsActive()).toBe(true);
    });

    it('should default deletedAt to null', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      expect(region.getDeletedAt()).toBeNull();
    });

    it('should return a RegionId from getId()', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      expect(region.getId()).toBeInstanceOf(RegionId);
    });

    it('should generate a unique id for each call', () => {
      const r1 = Region.create(NAME, CODE, DESCRIPTION);
      const r2 = Region.create(NAME, CODE, DESCRIPTION);
      expect(r1.getId().getValue()).not.toBe(r2.getId().getValue());
    });
  });

  // ── reconstitute() ──────────────────────────────────────────────────────────

  describe('reconstitute()', () => {
    it('should NOT emit any domain events', () => {
      const id = RegionId.create();
      const region = Region.reconstitute(
        id, NAME, CODE, DESCRIPTION, true, new Date(), new Date(), null,
      );
      expect(region.getUncommittedEvents()).toHaveLength(0);
    });

    it('should restore all scalar fields correctly', () => {
      const id = RegionId.create();
      const createdAt = new Date('2024-01-01T00:00:00Z');
      const updatedAt = new Date('2024-06-01T00:00:00Z');
      const region = Region.reconstitute(
        id, NAME, CODE, DESCRIPTION, false, createdAt, updatedAt, null,
      );
      expect(region.getName()).toBe(NAME);
      expect(region.getCode()).toBe(CODE);
      expect(region.getDescription()).toBe(DESCRIPTION);
      expect(region.getIsActive()).toBe(false);
      expect(region.getCreatedAt()).toBe(createdAt);
      expect(region.getUpdatedAt()).toBe(updatedAt);
    });

    it('should restore deletedAt when provided', () => {
      const id = RegionId.create();
      const deletedAt = new Date('2025-01-01T00:00:00Z');
      const region = Region.reconstitute(
        id, NAME, CODE, DESCRIPTION, false, new Date(), new Date(), deletedAt,
      );
      expect(region.getDeletedAt()).toBe(deletedAt);
    });
  });

  // ── updateDetails() ──────────────────────────────────────────────────────────

  describe('updateDetails()', () => {
    it('should update name when provided', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      region.updateDetails('EU West');
      expect(region.getName()).toBe('EU West');
    });

    it('should update description when provided', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      region.updateDetails(undefined, 'Updated description');
      expect(region.getDescription()).toBe('Updated description');
    });

    it('should leave name unchanged when not provided', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      region.updateDetails(undefined, 'New desc');
      expect(region.getName()).toBe(NAME);
    });
  });

  // ── activate() / deactivate() ────────────────────────────────────────────────

  describe('deactivate()', () => {
    it('should set isActive to false', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      region.deactivate();
      expect(region.getIsActive()).toBe(false);
    });
  });

  describe('activate()', () => {
    it('should set isActive to true after deactivation', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      region.deactivate();
      region.activate();
      expect(region.getIsActive()).toBe(true);
    });
  });

  // ── delete() / isDeleted() ────────────────────────────────────────────────────

  describe('delete()', () => {
    it('should set deletedAt to a Date instance', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      region.delete();
      expect(region.getDeletedAt()).toBeInstanceOf(Date);
    });
  });

  describe('isDeleted()', () => {
    it('should return false when not deleted', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      expect(region.isDeleted()).toBe(false);
    });

    it('should return true after delete() is called', () => {
      const region = Region.create(NAME, CODE, DESCRIPTION);
      region.delete();
      expect(region.isDeleted()).toBe(true);
    });
  });
});
