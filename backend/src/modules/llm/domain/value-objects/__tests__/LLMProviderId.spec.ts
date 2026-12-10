import { LLMProviderId } from "../LLMProviderId";

describe("LLMProviderId", () => {
  describe("create", () => {
    it("should create with a valid string value", () => {
      // Arrange
      const raw = "550e8400-e29b-41d4-a716-446655440000";

      // Act
      const id = LLMProviderId.create(raw);

      // Assert
      expect(id.getValue()).toBe(raw);
    });

    it("should throw when value is an empty string", () => {
      expect(() => LLMProviderId.create("")).toThrow(
        "LLMProviderId cannot be empty",
      );
    });

    it("should throw when value is only whitespace", () => {
      expect(() => LLMProviderId.create("   ")).toThrow(
        "LLMProviderId cannot be empty",
      );
    });
  });

  describe("generate", () => {
    it("should produce a non-empty UUID string", () => {
      // Act
      const id = LLMProviderId.generate();

      // Assert
      expect(id.getValue()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
    });

    it("should generate a unique id on each call", () => {
      const id1 = LLMProviderId.generate();
      const id2 = LLMProviderId.generate();

      expect(id1.getValue()).not.toBe(id2.getValue());
    });
  });

  describe("getValue / toString", () => {
    it("toString returns the same value as getValue", () => {
      const raw = "my-provider-id";
      const id = LLMProviderId.create(raw);

      expect(id.toString()).toBe(id.getValue());
    });
  });

  describe("equals", () => {
    it("should return true for ids with the same value", () => {
      const raw = "same-id";
      const a = LLMProviderId.create(raw);
      const b = LLMProviderId.create(raw);

      expect(a.equals(b)).toBe(true);
    });

    it("should return false for ids with different values", () => {
      const a = LLMProviderId.create("id-a");
      const b = LLMProviderId.create("id-b");

      expect(a.equals(b)).toBe(false);
    });
  });

  describe("immutability", () => {
    it("should be frozen after creation", () => {
      const id = LLMProviderId.create("test-id");

      expect(Object.isFrozen(id)).toBe(true);
    });
  });
});
