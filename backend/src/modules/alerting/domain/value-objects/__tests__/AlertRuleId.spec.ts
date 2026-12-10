import { AlertRuleId } from "../AlertRuleId";

describe("AlertRuleId", () => {
  describe("generate()", () => {
    it("should generate a valid UUID", () => {
      const id = AlertRuleId.generate();
      expect(id.toString()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it("should generate unique IDs on each call", () => {
      const id1 = AlertRuleId.generate();
      const id2 = AlertRuleId.generate();
      expect(id1.toString()).not.toBe(id2.toString());
    });
  });

  describe("fromString()", () => {
    it("should create an AlertRuleId from a valid string", () => {
      const value = "123e4567-e89b-12d3-a456-426614174000";
      const id = AlertRuleId.fromString(value);
      expect(id.toString()).toBe(value);
    });

    it("should throw when given an empty string", () => {
      expect(() => AlertRuleId.fromString("")).toThrow("Invalid AlertRuleId");
    });

    it("should throw when given a non-string value", () => {
      expect(() => AlertRuleId.fromString(null as unknown as string)).toThrow(
        "Invalid AlertRuleId",
      );
    });

    it("should throw when given undefined", () => {
      expect(() =>
        AlertRuleId.fromString(undefined as unknown as string),
      ).toThrow("Invalid AlertRuleId");
    });
  });

  describe("equals()", () => {
    it("should return true when two IDs have the same value", () => {
      const value = "123e4567-e89b-12d3-a456-426614174000";
      const id1 = AlertRuleId.fromString(value);
      const id2 = AlertRuleId.fromString(value);
      expect(id1.equals(id2)).toBe(true);
    });

    it("should return false when two IDs have different values", () => {
      const id1 = AlertRuleId.generate();
      const id2 = AlertRuleId.generate();
      expect(id1.equals(id2)).toBe(false);
    });
  });

  describe("toString()", () => {
    it("should return the underlying string value", () => {
      const value = "test-id-string";
      const id = AlertRuleId.fromString(value);
      expect(id.toString()).toBe(value);
    });
  });
});
