import { TenantId } from "../TenantId";

describe("TenantId", () => {
  const VALID_UUID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

  describe("create()", () => {
    it("should create with a provided valid UUID", () => {
      const id = TenantId.create(VALID_UUID);
      expect(id.getValue()).toBe(VALID_UUID);
    });

    it("should auto-generate a UUID when no argument is supplied", () => {
      const id = TenantId.create();
      const value = id.getValue();
      // UUID v4 pattern
      expect(value).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it("should generate distinct UUIDs on each call without arguments", () => {
      const id1 = TenantId.create();
      const id2 = TenantId.create();
      expect(id1.getValue()).not.toBe(id2.getValue());
    });

    it("should use a generated UUID when an empty string is passed (falsy fallback)", () => {
      // "" is falsy → randomUUID() is used instead
      const id = TenantId.create("");
      expect(id.getValue()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });
  });

  describe("getValue()", () => {
    it("should return the exact string the instance was created with", () => {
      const id = TenantId.create(VALID_UUID);
      expect(id.getValue()).toBe(VALID_UUID);
    });
  });

  describe("equals()", () => {
    it("should return true when two instances share the same value", () => {
      const id1 = TenantId.create(VALID_UUID);
      const id2 = TenantId.create(VALID_UUID);
      expect(id1.equals(id2)).toBe(true);
    });

    it("should return false when two instances have different values", () => {
      const id1 = TenantId.create(VALID_UUID);
      const id2 = TenantId.create("00000000-0000-4000-8000-000000000000");
      expect(id1.equals(id2)).toBe(false);
    });
  });

  describe("toString()", () => {
    it("should return the underlying string value", () => {
      const id = TenantId.create(VALID_UUID);
      expect(id.toString()).toBe(VALID_UUID);
    });
  });
});
