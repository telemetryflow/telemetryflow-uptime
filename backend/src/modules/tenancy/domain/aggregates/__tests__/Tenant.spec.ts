import { Tenant } from "../Tenant";
import { TenantId } from "../../value-objects/TenantId";
import { WorkspaceId } from "../../value-objects/WorkspaceId";

const TENANT_ID_VALUE = "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff";
const WS_ID_VALUE = "33333333-4444-4555-8666-777777777777";

function makeWorkspaceId(): WorkspaceId {
  return WorkspaceId.create(WS_ID_VALUE);
}

describe("Tenant", () => {
  describe("create()", () => {
    it("should create with required fields, defaulting isActive = true", () => {
      // Arrange + Act
      const tenant = Tenant.create("Default Tenant", "default", makeWorkspaceId());

      // Assert
      expect(tenant.getName()).toBe("Default Tenant");
      expect(tenant.getCode()).toBe("default");
      expect(tenant.getWorkspaceId().getValue()).toBe(WS_ID_VALUE);
      expect(tenant.getDescription()).toBeNull();
      expect(tenant.getIsActive()).toBe(true);
      expect(tenant.getDeletedAt()).toBeNull();
    });

    it("should persist optional description when provided", () => {
      const tenant = Tenant.create(
        "Named Tenant",
        "named",
        makeWorkspaceId(),
        "A specific tenant",
      );
      expect(tenant.getDescription()).toBe("A specific tenant");
    });

    it("should assign a generated TenantId", () => {
      const tenant = Tenant.create("T", "t", makeWorkspaceId());
      expect(tenant.getId()).toBeInstanceOf(TenantId);
      expect(tenant.getId().getValue()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it("should emit exactly one TenantCreatedEvent", () => {
      const tenant = Tenant.create("NewTenant", "new", makeWorkspaceId());
      const events = tenant.getUncommittedEvents();
      expect(events).toHaveLength(1);
      expect(events[0]).toBeDefined();
    });
  });

  describe("reconstitute()", () => {
    it("should restore all fields without emitting domain events", () => {
      // Arrange
      const id = TenantId.create(TENANT_ID_VALUE);
      const createdAt = new Date("2023-03-01T00:00:00Z");
      const updatedAt = new Date("2023-09-01T00:00:00Z");

      // Act
      const tenant = Tenant.reconstitute(
        id,
        "Restored Tenant",
        "restored",
        "Restored description",
        makeWorkspaceId(),
        false,
        createdAt,
        updatedAt,
        null,
      );

      // Assert
      expect(tenant.getId().getValue()).toBe(TENANT_ID_VALUE);
      expect(tenant.getName()).toBe("Restored Tenant");
      expect(tenant.getCode()).toBe("restored");
      expect(tenant.getIsActive()).toBe(false);
      expect(tenant.getCreatedAt()).toEqual(createdAt);
      expect(tenant.getUpdatedAt()).toEqual(updatedAt);
      expect(tenant.getUncommittedEvents()).toHaveLength(0);
    });
  });

  describe("updateDetails()", () => {
    it("should update name when provided", () => {
      const tenant = Tenant.create("Old Name", "old", makeWorkspaceId());
      tenant.updateDetails("New Name");
      expect(tenant.getName()).toBe("New Name");
    });

    it("should set description to null when empty string is passed", () => {
      const tenant = Tenant.create("T", "t", makeWorkspaceId(), "Some desc");
      tenant.updateDetails(undefined, "");
      expect(tenant.getDescription()).toBeNull();
    });

    it("should advance updatedAt after calling updateDetails", () => {
      const tenant = Tenant.create("T", "t", makeWorkspaceId());
      const before = tenant.getUpdatedAt();
      tenant.updateDetails("Updated Tenant");
      expect(tenant.getUpdatedAt().getTime()).toBeGreaterThanOrEqual(before.getTime());
    });

    it("should not change name when name argument is undefined", () => {
      const tenant = Tenant.create("Unchanged", "code", makeWorkspaceId());
      tenant.updateDetails(undefined, "new desc");
      expect(tenant.getName()).toBe("Unchanged");
    });
  });

  describe("activate() / deactivate()", () => {
    it("should activate an inactive tenant", () => {
      const id = TenantId.create(TENANT_ID_VALUE);
      const now = new Date();
      const tenant = Tenant.reconstitute(
        id, "T", "t", null, makeWorkspaceId(), false, now, now, null,
      );

      tenant.activate();

      expect(tenant.getIsActive()).toBe(true);
    });

    it("should deactivate an active tenant", () => {
      const tenant = Tenant.create("Active", "active", makeWorkspaceId());
      tenant.deactivate();
      expect(tenant.getIsActive()).toBe(false);
    });
  });

  describe("delete()", () => {
    it("should mark the tenant as soft-deleted", () => {
      const tenant = Tenant.create("ToDelete", "del", makeWorkspaceId());
      expect(tenant.isDeleted()).toBe(false);

      tenant.delete();

      expect(tenant.isDeleted()).toBe(true);
      expect(tenant.getDeletedAt()).toBeInstanceOf(Date);
    });
  });
});
