import { OrganizationId } from "../OrganizationId";

describe("OrganizationId", () => {
  const VALID_UUID = "c3d4e5f6-a7b8-4901-cdef-012345678902";

  describe("create()", () => {
    it("should create with a provided valid UUID", () => {
      const id = OrganizationId.create(VALID_UUID);
      expect(id.getValue()).toBe(VALID_UUID);
    });

    it("should auto-generate a UUID when no argument is supplied", () => {
      const id = OrganizationId.create();
      expect(id.getValue()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it("should generate distinct UUIDs on successive no-arg calls", () => {
      const id1 = OrganizationId.create();
      const id2 = OrganizationId.create();
      expect(id1.getValue()).not.toBe(id2.getValue());
    });

    it("should throw when an explicit empty string is passed", () => {
      // OrganizationId has an explicit guard: if id !== undefined && id.trim() === '' → throw
      expect(() => OrganizationId.create("")).toThrow(
        "OrganizationId cannot be empty",
      );
    });

    it("should throw when a whitespace-only string is passed", () => {
      expect(() => OrganizationId.create("   ")).toThrow(
        "OrganizationId cannot be empty",
      );
    });
  });

  describe("getValue()", () => {
    it("should return the exact string the instance was created with", () => {
      const id = OrganizationId.create(VALID_UUID);
      expect(id.getValue()).toBe(VALID_UUID);
    });
  });

  describe("equals()", () => {
    it("should return true when two instances share the same value", () => {
      const id1 = OrganizationId.create(VALID_UUID);
      const id2 = OrganizationId.create(VALID_UUID);
      expect(id1.equals(id2)).toBe(true);
    });

    it("should return false when two instances have different values", () => {
      const id1 = OrganizationId.create(VALID_UUID);
      const id2 = OrganizationId.create("aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee");
      expect(id1.equals(id2)).toBe(false);
    });
  });

  describe("toString()", () => {
    it("should return the underlying string value", () => {
      const id = OrganizationId.create(VALID_UUID);
      expect(id.toString()).toBe(VALID_UUID);
    });
  });
});
