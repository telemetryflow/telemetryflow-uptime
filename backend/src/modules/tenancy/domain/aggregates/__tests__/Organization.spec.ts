import { Organization } from "../Organization";
import { OrganizationId } from "../../value-objects/OrganizationId";
import { RegionId } from "../../value-objects/RegionId";

const ORG_ID_VALUE = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const REGION_ID_VALUE = "11111111-2222-4333-8444-555555555555";

function makeRegionId(): RegionId {
  return RegionId.create(REGION_ID_VALUE);
}

describe("Organization", () => {
  describe("create()", () => {
    it("should create with required fields, defaulting isActive = true and no soft-delete", () => {
      // Arrange + Act
      const org = Organization.create("Acme Corp", "acme", makeRegionId());

      // Assert
      expect(org.getName()).toBe("Acme Corp");
      expect(org.getCode()).toBe("acme");
      expect(org.getRegionId().getValue()).toBe(REGION_ID_VALUE);
      expect(org.getDescription()).toBeNull();
      expect(org.getDomain()).toBeNull();
      expect(org.getIsActive()).toBe(true);
      expect(org.getDeletedAt()).toBeNull();
    });

    it("should persist optional description and domain when provided", () => {
      const org = Organization.create(
        "TelemetryFlow",
        "telemetryflow",
        makeRegionId(),
        "Observability platform",
        "telemetryflow.io",
      );

      expect(org.getDescription()).toBe("Observability platform");
      expect(org.getDomain()).toBe("telemetryflow.io");
    });

    it("should assign a generated OrganizationId", () => {
      const org = Organization.create("Test Org", "test", makeRegionId());
      expect(org.getId()).toBeInstanceOf(OrganizationId);
      expect(org.getId().getValue()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it("should emit exactly one OrganizationCreatedEvent", () => {
      const org = Organization.create("New Org", "new", makeRegionId());
      const events = org.getUncommittedEvents();
      expect(events).toHaveLength(1);
      expect(events[0]).toBeDefined();
    });
  });

  describe("reconstitute()", () => {
    it("should restore all fields without emitting domain events", () => {
      // Arrange
      const id = OrganizationId.create(ORG_ID_VALUE);
      const createdAt = new Date("2023-01-01T00:00:00Z");
      const updatedAt = new Date("2023-06-01T00:00:00Z");

      // Act
      const org = Organization.reconstitute(
        id,
        "Restored Org",
        "restored",
        "Restored description",
        "restored.io",
        makeRegionId(),
        false,
        createdAt,
        updatedAt,
        null,
      );

      // Assert
      expect(org.getId().getValue()).toBe(ORG_ID_VALUE);
      expect(org.getName()).toBe("Restored Org");
      expect(org.getIsActive()).toBe(false);
      expect(org.getCreatedAt()).toEqual(createdAt);
      expect(org.getUncommittedEvents()).toHaveLength(0);
    });
  });

  describe("updateDetails()", () => {
    it("should update name when provided", () => {
      const org = Organization.create("Old Name", "code", makeRegionId());
      org.updateDetails("New Name");
      expect(org.getName()).toBe("New Name");
    });

    it("should set description to null when empty string is passed", () => {
      const org = Organization.create("Org", "org", makeRegionId(), "Existing desc");
      org.updateDetails(undefined, "");
      expect(org.getDescription()).toBeNull();
    });

    it("should set domain to null when empty string is passed", () => {
      const org = Organization.create("Org", "org", makeRegionId(), undefined, "example.io");
      org.updateDetails(undefined, undefined, "");
      expect(org.getDomain()).toBeNull();
    });

    it("should advance updatedAt after calling updateDetails", () => {
      const org = Organization.create("Org", "org", makeRegionId());
      const before = org.getUpdatedAt();
      org.updateDetails("Updated Org");
      expect(org.getUpdatedAt().getTime()).toBeGreaterThanOrEqual(before.getTime());
    });
  });

  describe("changeRegion()", () => {
    it("should replace the regionId with the new one", () => {
      const org = Organization.create("Org", "org", makeRegionId());
      const newRegionId = RegionId.create("ffffffff-eeee-4ddd-8ccc-bbbbbbbbbbbb");

      org.changeRegion(newRegionId);

      expect(org.getRegionId().getValue()).toBe("ffffffff-eeee-4ddd-8ccc-bbbbbbbbbbbb");
    });
  });

  describe("activate() / deactivate()", () => {
    it("should activate an inactive organization", () => {
      const id = OrganizationId.create(ORG_ID_VALUE);
      const now = new Date();
      const org = Organization.reconstitute(
        id, "O", "o", null, null, makeRegionId(), false, now, now, null,
      );

      org.activate();

      expect(org.getIsActive()).toBe(true);
    });

    it("should deactivate an active organization", () => {
      const org = Organization.create("Org", "org", makeRegionId());
      org.deactivate();
      expect(org.getIsActive()).toBe(false);
    });
  });

  describe("delete()", () => {
    it("should set deletedAt and mark the aggregate as deleted", () => {
      const org = Organization.create("ToDelete", "del", makeRegionId());
      expect(org.isDeleted()).toBe(false);

      org.delete();

      expect(org.isDeleted()).toBe(true);
      expect(org.getDeletedAt()).toBeInstanceOf(Date);
    });
  });
});
