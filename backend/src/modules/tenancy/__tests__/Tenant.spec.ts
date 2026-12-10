import { Tenant } from '../domain/aggregates/Tenant';
import { TenantId } from '../domain/value-objects/TenantId';
import { WorkspaceId } from '../domain/value-objects/WorkspaceId';
import { TenantCreatedEvent } from '../domain/events/TenantCreated.event';

describe('Tenant', () => {
  const NAME = 'Acme Corp';
  const CODE = 'ACM';
  const WORKSPACE_ID = WorkspaceId.create('550e8400-e29b-41d4-a716-446655440003');

  // ── create() ────────────────────────────────────────────────────────────────

  describe('create()', () => {
    it('should emit exactly one TenantCreated domain event', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      const events = tenant.getUncommittedEvents();
      expect(events).toHaveLength(1);
      expect(events[0]).toBeInstanceOf(TenantCreatedEvent);
    });

    it('should populate event fields with correct name, code, and workspaceId', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      const event = tenant.getUncommittedEvents()[0] as TenantCreatedEvent;
      expect(event.name).toBe(NAME);
      expect(event.code).toBe(CODE);
      expect(event.workspaceId).toBe(WORKSPACE_ID.getValue());
    });

    it('should populate event tenantId with a non-empty string', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      const event = tenant.getUncommittedEvents()[0] as TenantCreatedEvent;
      expect(event.tenantId).toBeTruthy();
    });

    it('should set name correctly', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      expect(tenant.getName()).toBe(NAME);
    });

    it('should set code correctly', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      expect(tenant.getCode()).toBe(CODE);
    });

    it('should default isActive to true', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      expect(tenant.getIsActive()).toBe(true);
    });

    it('should default deletedAt to null', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      expect(tenant.getDeletedAt()).toBeNull();
    });

    it('should default description to null when not provided', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      expect(tenant.getDescription()).toBeNull();
    });

    it('should set description when provided', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID, 'A tenant description');
      expect(tenant.getDescription()).toBe('A tenant description');
    });

    it('should store workspaceId correctly', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      expect(tenant.getWorkspaceId().getValue()).toBe(WORKSPACE_ID.getValue());
    });

    it('should return a TenantId from getId()', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      expect(tenant.getId()).toBeInstanceOf(TenantId);
    });

    it('should generate a unique id for each call', () => {
      const t1 = Tenant.create(NAME, CODE, WORKSPACE_ID);
      const t2 = Tenant.create(NAME, CODE, WORKSPACE_ID);
      expect(t1.getId().getValue()).not.toBe(t2.getId().getValue());
    });
  });

  // ── reconstitute() ──────────────────────────────────────────────────────────

  describe('reconstitute()', () => {
    it('should NOT emit any domain events', () => {
      const id = TenantId.create();
      const tenant = Tenant.reconstitute(
        id, NAME, CODE, null, WORKSPACE_ID,
        true, new Date(), new Date(), null,
      );
      expect(tenant.getUncommittedEvents()).toHaveLength(0);
    });

    it('should restore all scalar fields correctly', () => {
      const id = TenantId.create();
      const createdAt = new Date('2024-03-01T00:00:00Z');
      const updatedAt = new Date('2024-09-01T00:00:00Z');
      const tenant = Tenant.reconstitute(
        id, NAME, CODE, 'restored desc', WORKSPACE_ID,
        false, createdAt, updatedAt, null,
      );
      expect(tenant.getName()).toBe(NAME);
      expect(tenant.getCode()).toBe(CODE);
      expect(tenant.getDescription()).toBe('restored desc');
      expect(tenant.getIsActive()).toBe(false);
      expect(tenant.getCreatedAt()).toBe(createdAt);
      expect(tenant.getUpdatedAt()).toBe(updatedAt);
    });

    it('should restore deletedAt when provided', () => {
      const id = TenantId.create();
      const deletedAt = new Date('2025-05-01T00:00:00Z');
      const tenant = Tenant.reconstitute(
        id, NAME, CODE, null, WORKSPACE_ID,
        false, new Date(), new Date(), deletedAt,
      );
      expect(tenant.getDeletedAt()).toBe(deletedAt);
    });
  });

  // ── updateDetails() ──────────────────────────────────────────────────────────

  describe('updateDetails()', () => {
    it('should update name when provided', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      tenant.updateDetails('Renamed Tenant');
      expect(tenant.getName()).toBe('Renamed Tenant');
    });

    it('should update description when provided', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      tenant.updateDetails(undefined, 'New description');
      expect(tenant.getDescription()).toBe('New description');
    });

    it('should set description to null when empty string is provided', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID, 'old desc');
      tenant.updateDetails(undefined, '');
      expect(tenant.getDescription()).toBeNull();
    });
  });

  // ── activate() / deactivate() ────────────────────────────────────────────────

  describe('deactivate()', () => {
    it('should set isActive to false', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      tenant.deactivate();
      expect(tenant.getIsActive()).toBe(false);
    });
  });

  describe('activate()', () => {
    it('should set isActive to true after deactivation', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      tenant.deactivate();
      tenant.activate();
      expect(tenant.getIsActive()).toBe(true);
    });
  });

  // ── delete() / isDeleted() ────────────────────────────────────────────────────

  describe('delete()', () => {
    it('should set deletedAt to a Date instance', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      tenant.delete();
      expect(tenant.getDeletedAt()).toBeInstanceOf(Date);
    });
  });

  describe('isDeleted()', () => {
    it('should return false when not deleted', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      expect(tenant.isDeleted()).toBe(false);
    });

    it('should return true after delete() is called', () => {
      const tenant = Tenant.create(NAME, CODE, WORKSPACE_ID);
      tenant.delete();
      expect(tenant.isDeleted()).toBe(true);
    });
  });
});
