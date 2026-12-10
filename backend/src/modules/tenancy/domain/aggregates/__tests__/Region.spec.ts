import { Region } from "../Region";
import { RegionId } from "../../value-objects/RegionId";

const REGION_ID_VALUE = "22222222-3333-4444-8555-666666666666";

describe("Region", () => {
  describe("create()", () => {
    it("should create a region with the provided fields and isActive = true", () => {
      // Arrange + Act
      const region = Region.create("Asia Pacific", "ap-southeast-1", "Singapore region");

      // Assert
      expect(region.getName()).toBe("Asia Pacific");
      expect(region.getCode()).toBe("ap-southeast-1");
      expect(region.getDescription()).toBe("Singapore region");
      expect(region.getIsActive()).toBe(true);
      expect(region.getDeletedAt()).toBeNull();
    });

    it("should assign a generated RegionId", () => {
      const region = Region.create("EU West", "eu-west-1", "Ireland region");
      expect(region.getId()).toBeInstanceOf(RegionId);
      expect(region.getId().getValue()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it("should emit a RegionCreatedEvent after creation", () => {
      const region = Region.create("US East", "us-east-1", "Virginia region");
      const events = region.getUncommittedEvents();
      expect(events).toHaveLength(1);
      expect(events[0]).toBeDefined();
    });
  });

  describe("reconstitute()", () => {
    it("should restore all fields without emitting domain events", () => {
      // Arrange
      const id = RegionId.create(REGION_ID_VALUE);
      const createdAt = new Date("2023-06-01T00:00:00Z");
      const updatedAt = new Date("2023-06-15T00:00:00Z");

      // Act
      const region = Region.reconstitute(
        id,
        "Restored Region",
        "restored",
        "Restored description",
        false,
        createdAt,
        updatedAt,
        null,
      );

      // Assert
      expect(region.getId().getValue()).toBe(REGION_ID_VALUE);
      expect(region.getName()).toBe("Restored Region");
      expect(region.getIsActive()).toBe(false);
      expect(region.getCreatedAt()).toEqual(createdAt);
      expect(region.getUpdatedAt()).toEqual(updatedAt);
      expect(region.getUncommittedEvents()).toHaveLength(0);
    });

    it("should reflect a soft-deleted state when deletedAt is set", () => {
      const id = RegionId.create(REGION_ID_VALUE);
      const deletedAt = new Date("2024-01-01T00:00:00Z");
      const now = new Date();

      const region = Region.reconstitute(id, "Old", "old", "desc", false, now, now, deletedAt);

      expect(region.isDeleted()).toBe(true);
      expect(region.getDeletedAt()).toEqual(deletedAt);
    });
  });

  describe("updateDetails()", () => {
    it("should update name when provided", () => {
      const region = Region.create("Old Region", "old", "Old desc");
      region.updateDetails("New Region");
      expect(region.getName()).toBe("New Region");
    });

    it("should update description when provided", () => {
      const region = Region.create("Region", "code", "Old desc");
      region.updateDetails(undefined, "New desc");
      expect(region.getDescription()).toBe("New desc");
    });

    it("should advance updatedAt after calling updateDetails", () => {
      const region = Region.create("Region", "code", "desc");
      const before = region.getUpdatedAt();
      region.updateDetails("Updated");
      expect(region.getUpdatedAt().getTime()).toBeGreaterThanOrEqual(before.getTime());
    });
  });

  describe("activate() / deactivate()", () => {
    it("should activate an inactive region", () => {
      const id = RegionId.create(REGION_ID_VALUE);
      const now = new Date();
      const region = Region.reconstitute(id, "R", "r", "d", false, now, now, null);

      region.activate();

      expect(region.getIsActive()).toBe(true);
    });

    it("should deactivate an active region", () => {
      const region = Region.create("Active", "active", "desc");
      region.deactivate();
      expect(region.getIsActive()).toBe(false);
    });
  });

  describe("delete()", () => {
    it("should mark the region as soft-deleted", () => {
      const region = Region.create("ToDelete", "del", "desc");
      expect(region.isDeleted()).toBe(false);

      region.delete();

      expect(region.isDeleted()).toBe(true);
      expect(region.getDeletedAt()).toBeInstanceOf(Date);
    });
  });
});
