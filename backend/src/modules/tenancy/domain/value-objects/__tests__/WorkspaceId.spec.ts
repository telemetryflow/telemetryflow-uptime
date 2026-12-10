import { WorkspaceId } from "../WorkspaceId";

describe("WorkspaceId", () => {
  const VALID_UUID = "b2c3d4e5-f6a7-4890-bcde-f01234567891";

  describe("create()", () => {
    it("should create with a provided valid UUID", () => {
      const id = WorkspaceId.create(VALID_UUID);
      expect(id.getValue()).toBe(VALID_UUID);
    });

    it("should auto-generate a UUID when no argument is supplied", () => {
      const id = WorkspaceId.create();
      expect(id.getValue()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it("should generate distinct UUIDs on each call without arguments", () => {
      const id1 = WorkspaceId.create();
      const id2 = WorkspaceId.create();
      expect(id1.getValue()).not.toBe(id2.getValue());
    });

    it("should fall back to a generated UUID when an empty string is passed", () => {
      // "" is falsy → randomUUID() is used
      const id = WorkspaceId.create("");
      expect(id.getValue()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });
  });

  describe("getValue()", () => {
    it("should return the exact string the instance was created with", () => {
      const id = WorkspaceId.create(VALID_UUID);
      expect(id.getValue()).toBe(VALID_UUID);
    });
  });

  describe("equals()", () => {
    it("should return true when two instances share the same value", () => {
      const id1 = WorkspaceId.create(VALID_UUID);
      const id2 = WorkspaceId.create(VALID_UUID);
      expect(id1.equals(id2)).toBe(true);
    });

    it("should return false when two instances have different values", () => {
      const id1 = WorkspaceId.create(VALID_UUID);
      const id2 = WorkspaceId.create("11111111-2222-4333-8444-555555555555");
      expect(id1.equals(id2)).toBe(false);
    });
  });

  describe("toString()", () => {
    it("should return the underlying string value", () => {
      const id = WorkspaceId.create(VALID_UUID);
      expect(id.toString()).toBe(VALID_UUID);
    });
  });
});
