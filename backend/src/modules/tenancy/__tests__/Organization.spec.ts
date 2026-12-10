import { Organization } from '../domain/aggregates/Organization';
import { OrganizationId } from '../domain/value-objects/OrganizationId';
import { RegionId } from '../domain/value-objects/RegionId';
import { OrganizationCreatedEvent } from '../domain/events/OrganizationCreated.event';

describe('Organization', () => {
  const NAME = 'TelemetryFlow';
  const CODE = 'TF';
  const REGION_ID = RegionId.create('550e8400-e29b-41d4-a716-446655440001');

  // ── create() ────────────────────────────────────────────────────────────────

  describe('create()', () => {
    it('should emit exactly one OrganizationCreated domain event', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      const events = org.getUncommittedEvents();
      expect(events).toHaveLength(1);
      expect(events[0]).toBeInstanceOf(OrganizationCreatedEvent);
    });

    it('should populate event fields with correct name, code, and regionId', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      const event = org.getUncommittedEvents()[0] as OrganizationCreatedEvent;
      expect(event.name).toBe(NAME);
      expect(event.code).toBe(CODE);
      expect(event.regionId).toBe(REGION_ID.getValue());
    });

    it('should populate event organizationId with a non-empty string', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      const event = org.getUncommittedEvents()[0] as OrganizationCreatedEvent;
      expect(event.organizationId).toBeTruthy();
    });

    it('should set name correctly', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      expect(org.getName()).toBe(NAME);
    });

    it('should set code correctly', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      expect(org.getCode()).toBe(CODE);
    });

    it('should default isActive to true', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      expect(org.getIsActive()).toBe(true);
    });

    it('should default deletedAt to null', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      expect(org.getDeletedAt()).toBeNull();
    });

    it('should default description to null when not provided', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      expect(org.getDescription()).toBeNull();
    });

    it('should set description when provided', () => {
      const org = Organization.create(NAME, CODE, REGION_ID, 'A platform description');
      expect(org.getDescription()).toBe('A platform description');
    });

    it('should default domain to null when not provided', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      expect(org.getDomain()).toBeNull();
    });

    it('should set domain when provided', () => {
      const org = Organization.create(NAME, CODE, REGION_ID, undefined, 'telemetryflow.io');
      expect(org.getDomain()).toBe('telemetryflow.io');
    });

    it('should return an OrganizationId from getId()', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      expect(org.getId()).toBeInstanceOf(OrganizationId);
    });

    it('should generate a unique id for each call', () => {
      const org1 = Organization.create(NAME, CODE, REGION_ID);
      const org2 = Organization.create(NAME, CODE, REGION_ID);
      expect(org1.getId().getValue()).not.toBe(org2.getId().getValue());
    });
  });

  // ── reconstitute() ──────────────────────────────────────────────────────────

  describe('reconstitute()', () => {
    it('should NOT emit any domain events', () => {
      const id = OrganizationId.create();
      const org = Organization.reconstitute(
        id, NAME, CODE, null, null, REGION_ID,
        true, new Date(), new Date(), null,
      );
      expect(org.getUncommittedEvents()).toHaveLength(0);
    });

    it('should restore name, code, description, and domain', () => {
      const id = OrganizationId.create();
      const org = Organization.reconstitute(
        id, NAME, CODE, 'desc', 'domain.com', REGION_ID,
        true, new Date(), new Date(), null,
      );
      expect(org.getName()).toBe(NAME);
      expect(org.getCode()).toBe(CODE);
      expect(org.getDescription()).toBe('desc');
      expect(org.getDomain()).toBe('domain.com');
    });

    it('should restore isActive flag', () => {
      const id = OrganizationId.create();
      const org = Organization.reconstitute(
        id, NAME, CODE, null, null, REGION_ID,
        false, new Date(), new Date(), null,
      );
      expect(org.getIsActive()).toBe(false);
    });

    it('should restore createdAt and updatedAt dates', () => {
      const id = OrganizationId.create();
      const createdAt = new Date('2024-01-01T00:00:00Z');
      const updatedAt = new Date('2024-06-15T12:00:00Z');
      const org = Organization.reconstitute(
        id, NAME, CODE, null, null, REGION_ID,
        true, createdAt, updatedAt, null,
      );
      expect(org.getCreatedAt()).toBe(createdAt);
      expect(org.getUpdatedAt()).toBe(updatedAt);
    });

    it('should restore deletedAt when set', () => {
      const id = OrganizationId.create();
      const deletedAt = new Date('2025-01-01T00:00:00Z');
      const org = Organization.reconstitute(
        id, NAME, CODE, null, null, REGION_ID,
        false, new Date(), new Date(), deletedAt,
      );
      expect(org.getDeletedAt()).toBe(deletedAt);
    });
  });

  // ── updateDetails() ──────────────────────────────────────────────────────────

  describe('updateDetails()', () => {
    it('should update name when a new name is provided', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      org.updateDetails('UpdatedName');
      expect(org.getName()).toBe('UpdatedName');
    });

    it('should update description when a new description is provided', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      org.updateDetails(undefined, 'New description');
      expect(org.getDescription()).toBe('New description');
    });

    it('should set description to null when empty string is provided', () => {
      const org = Organization.create(NAME, CODE, REGION_ID, 'old description');
      org.updateDetails(undefined, '');
      expect(org.getDescription()).toBeNull();
    });

    it('should update domain when a new domain is provided', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      org.updateDetails(undefined, undefined, 'newdomain.io');
      expect(org.getDomain()).toBe('newdomain.io');
    });

    it('should set domain to null when empty string is provided', () => {
      const org = Organization.create(NAME, CODE, REGION_ID, undefined, 'old.io');
      org.updateDetails(undefined, undefined, '');
      expect(org.getDomain()).toBeNull();
    });
  });

  // ── changeRegion() ───────────────────────────────────────────────────────────

  describe('changeRegion()', () => {
    it('should update the regionId to the new value', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      const newRegionId = RegionId.create();
      org.changeRegion(newRegionId);
      expect(org.getRegionId().getValue()).toBe(newRegionId.getValue());
    });
  });

  // ── activate() / deactivate() ────────────────────────────────────────────────

  describe('deactivate()', () => {
    it('should set isActive to false', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      org.deactivate();
      expect(org.getIsActive()).toBe(false);
    });
  });

  describe('activate()', () => {
    it('should set isActive to true after deactivation', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      org.deactivate();
      org.activate();
      expect(org.getIsActive()).toBe(true);
    });
  });

  // ── delete() / isDeleted() ────────────────────────────────────────────────────

  describe('delete()', () => {
    it('should set deletedAt to a Date instance', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      org.delete();
      expect(org.getDeletedAt()).toBeInstanceOf(Date);
    });
  });

  describe('isDeleted()', () => {
    it('should return false when deletedAt is null', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      expect(org.isDeleted()).toBe(false);
    });

    it('should return true after delete() is called', () => {
      const org = Organization.create(NAME, CODE, REGION_ID);
      org.delete();
      expect(org.isDeleted()).toBe(true);
    });
  });
});
