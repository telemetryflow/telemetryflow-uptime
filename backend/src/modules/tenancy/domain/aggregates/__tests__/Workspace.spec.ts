import { Workspace } from "../Workspace";
import { WorkspaceId } from "../../value-objects/WorkspaceId";
import { OrganizationId } from "../../value-objects/OrganizationId";

const ORG_ID_VALUE = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const WS_ID_VALUE = "11111111-2222-4333-8444-555555555555";

function makeOrgId(): OrganizationId {
  return OrganizationId.create(ORG_ID_VALUE);
}

describe("Workspace", () => {
  describe("create()", () => {
    it("should create a workspace with the provided fields and default isActive = true", () => {
      // Arrange + Act
      const ws = Workspace.create("Production", "prod", makeOrgId(), "Main workspace");

      // Assert
      expect(ws.getName()).toBe("Production");
      expect(ws.getCode()).toBe("prod");
      expect(ws.getDescription()).toBe("Main workspace");
      expect(ws.getOrganizationId().getValue()).toBe(ORG_ID_VALUE);
      expect(ws.getIsActive()).toBe(true);
      expect(ws.getDeletedAt()).toBeNull();
    });

    it("should set description to null when omitted", () => {
      const ws = Workspace.create("Staging", "staging", makeOrgId());
      expect(ws.getDescription()).toBeNull();
    });

    it("should emit a WorkspaceCreatedEvent after creation", () => {
      const ws = Workspace.create("Dev", "dev", makeOrgId());
      const events = ws.getUncommittedEvents();
      expect(events).toHaveLength(1);
      expect(events[0]).toBeDefined();
    });

    it("should assign a generated WorkspaceId", () => {
      const ws = Workspace.create("QA", "qa", makeOrgId());
      expect(ws.getId()).toBeInstanceOf(WorkspaceId);
      expect(ws.getId().getValue()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });
  });

  describe("reconstitute()", () => {
    it("should restore all fields without emitting events", () => {
      // Arrange
      const id = WorkspaceId.create(WS_ID_VALUE);
      const now = new Date("2024-01-01T00:00:00Z");

      // Act
      const ws = Workspace.reconstitute(
        id,
        "Restored",
        "restored",
        "Restored desc",
        makeOrgId(),
        false,
        now,
        now,
        null,
      );

      // Assert
      expect(ws.getId().getValue()).toBe(WS_ID_VALUE);
      expect(ws.getName()).toBe("Restored");
      expect(ws.getIsActive()).toBe(false);
      expect(ws.getUncommittedEvents()).toHaveLength(0);
    });
  });

  describe("updateDetails()", () => {
    it("should update the name when provided", () => {
      const ws = Workspace.create("Old Name", "old", makeOrgId());
      const beforeUpdate = ws.getUpdatedAt();

      ws.updateDetails("New Name");

      expect(ws.getName()).toBe("New Name");
      expect(ws.getUpdatedAt().getTime()).toBeGreaterThanOrEqual(beforeUpdate.getTime());
    });

    it("should update description to null when empty string is provided", () => {
      const ws = Workspace.create("Name", "code", makeOrgId(), "Some desc");
      ws.updateDetails(undefined, "");
      expect(ws.getDescription()).toBeNull();
    });

    it("should not change the name when name is undefined", () => {
      const ws = Workspace.create("Unchanged", "code", makeOrgId());
      ws.updateDetails(undefined, "new desc");
      expect(ws.getName()).toBe("Unchanged");
    });
  });

  describe("activate() / deactivate()", () => {
    it("should set isActive to true on activate()", () => {
      const id = WorkspaceId.create(WS_ID_VALUE);
      const now = new Date();
      const ws = Workspace.reconstitute(id, "W", "w", null, makeOrgId(), false, now, now, null);

      ws.activate();

      expect(ws.getIsActive()).toBe(true);
    });

    it("should set isActive to false on deactivate()", () => {
      const ws = Workspace.create("Active", "active", makeOrgId());
      ws.deactivate();
      expect(ws.getIsActive()).toBe(false);
    });
  });

  describe("delete()", () => {
    it("should set deletedAt to a non-null Date", () => {
      const ws = Workspace.create("ToDelete", "del", makeOrgId());
      expect(ws.isDeleted()).toBe(false);

      ws.delete();

      expect(ws.isDeleted()).toBe(true);
      expect(ws.getDeletedAt()).toBeInstanceOf(Date);
    });
  });
});
