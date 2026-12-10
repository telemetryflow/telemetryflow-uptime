import { MessageId } from "../MessageId";

describe("MessageId", () => {
  describe("create", () => {
    it("should create with a valid string value", () => {
      // Arrange
      const raw = "msg-uuid-1234";

      // Act
      const id = MessageId.create(raw);

      // Assert
      expect(id.getValue()).toBe(raw);
    });

    it("should throw when value is empty", () => {
      expect(() => MessageId.create("")).toThrow("MessageId cannot be empty");
    });

    it("should throw when value is only whitespace", () => {
      expect(() => MessageId.create("  \t  ")).toThrow(
        "MessageId cannot be empty",
      );
    });
  });

  describe("generate", () => {
    it("should produce a UUID-format string", () => {
      const id = MessageId.generate();

      expect(id.getValue()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
    });

    it("should be unique across calls", () => {
      const ids = Array.from({ length: 5 }, () => MessageId.generate());
      const values = ids.map((id) => id.getValue());
      const unique = new Set(values);

      expect(unique.size).toBe(5);
    });
  });

  describe("toString", () => {
    it("should return the same value as getValue", () => {
      const id = MessageId.create("msg-str-check");

      expect(id.toString()).toBe(id.getValue());
    });
  });

  describe("equals", () => {
    it("should be equal when same underlying value", () => {
      const a = MessageId.create("msg-x");
      const b = MessageId.create("msg-x");

      expect(a.equals(b)).toBe(true);
    });

    it("should not be equal when values differ", () => {
      const a = MessageId.create("msg-a");
      const b = MessageId.create("msg-b");

      expect(a.equals(b)).toBe(false);
    });
  });

  describe("immutability", () => {
    it("should be frozen", () => {
      const id = MessageId.create("frozen-msg");
      expect(Object.isFrozen(id)).toBe(true);
    });
  });
});
