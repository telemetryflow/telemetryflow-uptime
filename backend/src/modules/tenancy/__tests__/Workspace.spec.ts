import { Workspace } from '../domain/aggregates/Workspace';
import { WorkspaceId } from '../domain/value-objects/WorkspaceId';
import { OrganizationId } from '../domain/value-objects/OrganizationId';
import { WorkspaceCreatedEvent } from '../domain/events/WorkspaceCreated.event';

describe('Workspace', () => {
  const NAME = 'Default Workspace';
  const CODE = 'DW';
  const ORG_ID = OrganizationId.create('550e8400-e29b-41d4-a716-446655440002');

  // ── create() ────────────────────────────────────────────────────────────────

  describe('create()', () => {
    it('should emit exactly one WorkspaceCreated domain event', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      const events = ws.getUncommittedEvents();
      expect(events).toHaveLength(1);
      expect(events[0]).toBeInstanceOf(WorkspaceCreatedEvent);
    });

    it('should populate event fields with correct name, code, and organizationId', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      const event = ws.getUncommittedEvents()[0] as WorkspaceCreatedEvent;
      expect(event.name).toBe(NAME);
      expect(event.code).toBe(CODE);
      expect(event.organizationId).toBe(ORG_ID.getValue());
    });

    it('should populate event workspaceId with a non-empty string', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      const event = ws.getUncommittedEvents()[0] as WorkspaceCreatedEvent;
      expect(event.workspaceId).toBeTruthy();
    });

    it('should set name correctly', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      expect(ws.getName()).toBe(NAME);
    });

    it('should set code correctly', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      expect(ws.getCode()).toBe(CODE);
    });

    it('should default isActive to true', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      expect(ws.getIsActive()).toBe(true);
    });

    it('should default deletedAt to null', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      expect(ws.getDeletedAt()).toBeNull();
    });

    it('should default description to null when not provided', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      expect(ws.getDescription()).toBeNull();
    });

    it('should set description when provided', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID, 'A workspace description');
      expect(ws.getDescription()).toBe('A workspace description');
    });

    it('should store organizationId correctly', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      expect(ws.getOrganizationId().getValue()).toBe(ORG_ID.getValue());
    });

    it('should return a WorkspaceId from getId()', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      expect(ws.getId()).toBeInstanceOf(WorkspaceId);
    });

    it('should generate a unique id for each call', () => {
      const ws1 = Workspace.create(NAME, CODE, ORG_ID);
      const ws2 = Workspace.create(NAME, CODE, ORG_ID);
      expect(ws1.getId().getValue()).not.toBe(ws2.getId().getValue());
    });
  });

  // ── reconstitute() ──────────────────────────────────────────────────────────

  describe('reconstitute()', () => {
    it('should NOT emit any domain events', () => {
      const id = WorkspaceId.create();
      const ws = Workspace.reconstitute(
        id, NAME, CODE, null, ORG_ID,
        true, new Date(), new Date(), null,
      );
      expect(ws.getUncommittedEvents()).toHaveLength(0);
    });

    it('should restore all scalar fields correctly', () => {
      const id = WorkspaceId.create();
      const createdAt = new Date('2024-01-01T00:00:00Z');
      const updatedAt = new Date('2024-06-01T00:00:00Z');
      const ws = Workspace.reconstitute(
        id, NAME, CODE, 'restored desc', ORG_ID,
        false, createdAt, updatedAt, null,
      );
      expect(ws.getName()).toBe(NAME);
      expect(ws.getCode()).toBe(CODE);
      expect(ws.getDescription()).toBe('restored desc');
      expect(ws.getIsActive()).toBe(false);
      expect(ws.getCreatedAt()).toBe(createdAt);
      expect(ws.getUpdatedAt()).toBe(updatedAt);
    });

    it('should restore deletedAt when provided', () => {
      const id = WorkspaceId.create();
      const deletedAt = new Date('2025-03-01T00:00:00Z');
      const ws = Workspace.reconstitute(
        id, NAME, CODE, null, ORG_ID,
        false, new Date(), new Date(), deletedAt,
      );
      expect(ws.getDeletedAt()).toBe(deletedAt);
    });
  });

  // ── updateDetails() ──────────────────────────────────────────────────────────

  describe('updateDetails()', () => {
    it('should update name when provided', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      ws.updateDetails('Renamed Workspace');
      expect(ws.getName()).toBe('Renamed Workspace');
    });

    it('should update description when provided', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      ws.updateDetails(undefined, 'New description');
      expect(ws.getDescription()).toBe('New description');
    });

    it('should set description to null when empty string is provided', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID, 'existing');
      ws.updateDetails(undefined, '');
      expect(ws.getDescription()).toBeNull();
    });
  });

  // ── activate() / deactivate() ────────────────────────────────────────────────

  describe('deactivate()', () => {
    it('should set isActive to false', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      ws.deactivate();
      expect(ws.getIsActive()).toBe(false);
    });
  });

  describe('activate()', () => {
    it('should set isActive to true after deactivation', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      ws.deactivate();
      ws.activate();
      expect(ws.getIsActive()).toBe(true);
    });
  });

  // ── delete() / isDeleted() ────────────────────────────────────────────────────

  describe('delete()', () => {
    it('should set deletedAt to a Date instance', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      ws.delete();
      expect(ws.getDeletedAt()).toBeInstanceOf(Date);
    });
  });

  describe('isDeleted()', () => {
    it('should return false when not deleted', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      expect(ws.isDeleted()).toBe(false);
    });

    it('should return true after delete() is called', () => {
      const ws = Workspace.create(NAME, CODE, ORG_ID);
      ws.delete();
      expect(ws.isDeleted()).toBe(true);
    });
  });
});
