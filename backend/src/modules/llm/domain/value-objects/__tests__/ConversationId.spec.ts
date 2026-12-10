import { ConversationId } from "../ConversationId";

describe("ConversationId", () => {
  describe("create", () => {
    it("should create with a valid string value", () => {
      // Arrange
      const raw = "conv-abc-123";

      // Act
      const id = ConversationId.create(raw);

      // Assert
      expect(id.getValue()).toBe(raw);
    });

    it("should throw when value is an empty string", () => {
      expect(() => ConversationId.create("")).toThrow(
        "ConversationId cannot be empty",
      );
    });

    it("should throw when value is only whitespace", () => {
      expect(() => ConversationId.create("   ")).toThrow(
        "ConversationId cannot be empty",
      );
    });
  });

  describe("generate", () => {
    it("should produce a UUID-format string", () => {
      const id = ConversationId.generate();

      expect(id.getValue()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
    });

    it("should produce a unique value on each call", () => {
      const id1 = ConversationId.generate();
      const id2 = ConversationId.generate();

      expect(id1.getValue()).not.toBe(id2.getValue());
    });
  });

  describe("getValue / toString", () => {
    it("toString matches getValue", () => {
      const raw = "conv-toString-test";
      const id = ConversationId.create(raw);

      expect(id.toString()).toBe(raw);
      expect(id.getValue()).toBe(raw);
    });
  });

  describe("equals", () => {
    it("should return true when values are identical", () => {
      const raw = "same-conv-id";
      const a = ConversationId.create(raw);
      const b = ConversationId.create(raw);

      expect(a.equals(b)).toBe(true);
    });

    it("should return false when values differ", () => {
      const a = ConversationId.create("conv-a");
      const b = ConversationId.create("conv-b");

      expect(a.equals(b)).toBe(false);
    });
  });

  describe("immutability", () => {
    it("should be frozen after creation", () => {
      const id = ConversationId.create("frozen-conv");
      expect(Object.isFrozen(id)).toBe(true);
    });
  });
});
