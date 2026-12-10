import { RegionId } from "../RegionId";

describe("RegionId", () => {
  const VALID_UUID = "d4e5f6a7-b8c9-4012-def0-123456789013";

  describe("create()", () => {
    it("should create with a provided valid UUID", () => {
      const id = RegionId.create(VALID_UUID);
      expect(id.getValue()).toBe(VALID_UUID);
    });

    it("should auto-generate a UUID when no argument is supplied", () => {
      const id = RegionId.create();
      expect(id.getValue()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it("should generate distinct UUIDs on successive no-arg calls", () => {
      const id1 = RegionId.create();
      const id2 = RegionId.create();
      expect(id1.getValue()).not.toBe(id2.getValue());
    });

    it("should fall back to a generated UUID when an empty string is passed (falsy)", () => {
      // "" is falsy → randomUUID() is used (no explicit guard like OrganizationId)
      const id = RegionId.create("");
      expect(id.getValue()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });
  });

  describe("getValue()", () => {
    it("should return the exact string the instance was created with", () => {
      const id = RegionId.create(VALID_UUID);
      expect(id.getValue()).toBe(VALID_UUID);
    });
  });

  describe("equals()", () => {
    it("should return true when two instances share the same value", () => {
      const id1 = RegionId.create(VALID_UUID);
      const id2 = RegionId.create(VALID_UUID);
      expect(id1.equals(id2)).toBe(true);
    });

    it("should return false when two instances have different values", () => {
      const id1 = RegionId.create(VALID_UUID);
      const id2 = RegionId.create("ffffffff-eeee-4ddd-8ccc-bbbbbbbbbbbb");
      expect(id1.equals(id2)).toBe(false);
    });
  });

  describe("toString()", () => {
    it("should return the underlying string value", () => {
      const id = RegionId.create(VALID_UUID);
      expect(id.toString()).toBe(VALID_UUID);
    });
  });
});
