import {
  AlertCondition,
  AlertConditionProps,
  ConditionAggregation,
  ConditionOperator,
} from "../AlertCondition";

const validProps: AlertConditionProps = {
  metric: "system_cpu_usage_percent",
  aggregation: ConditionAggregation.AVG,
  operator: ConditionOperator.GREATER_THAN,
  threshold: 80,
  duration: "5m",
};

describe("AlertCondition", () => {
  describe("create()", () => {
    it("should create a condition with valid props", () => {
      const condition = AlertCondition.create(validProps);
      expect(condition.getMetric()).toBe("system_cpu_usage_percent");
      expect(condition.getAggregation()).toBe(ConditionAggregation.AVG);
      expect(condition.getOperator()).toBe(ConditionOperator.GREATER_THAN);
      expect(condition.getThreshold()).toBe(80);
      expect(condition.getDuration()).toBe("5m");
    });

    it("should default aggregation to AVG when not provided", () => {
      const condition = AlertCondition.create({
        ...validProps,
        aggregation: undefined as unknown as ConditionAggregation,
      });
      expect(condition.getAggregation()).toBe(ConditionAggregation.AVG);
    });

    it("should throw when metric is missing", () => {
      expect(() =>
        AlertCondition.create({ ...validProps, metric: "" }),
      ).toThrow("Metric is required");
    });

    it("should throw when threshold is missing", () => {
      expect(() =>
        AlertCondition.create({
          ...validProps,
          threshold: undefined as unknown as number,
        }),
      ).toThrow("Threshold is required");
    });

    it("should throw when duration is missing", () => {
      expect(() =>
        AlertCondition.create({ ...validProps, duration: "" }),
      ).toThrow("Duration is required");
    });
  });

  describe("evaluate()", () => {
    it("should return true when value satisfies gt operator", () => {
      const condition = AlertCondition.create(validProps); // threshold=80, gt
      expect(condition.evaluate(85)).toBe(true);
    });

    it("should return false when value does not satisfy gt operator", () => {
      const condition = AlertCondition.create(validProps);
      expect(condition.evaluate(75)).toBe(false);
    });

    it("should handle gte operator correctly", () => {
      const condition = AlertCondition.create({
        ...validProps,
        operator: ConditionOperator.GREATER_THAN_OR_EQUAL,
        threshold: 80,
      });
      expect(condition.evaluate(80)).toBe(true);
      expect(condition.evaluate(79)).toBe(false);
    });

    it("should handle lt operator correctly", () => {
      const condition = AlertCondition.create({
        ...validProps,
        operator: ConditionOperator.LESS_THAN,
        threshold: 50,
      });
      expect(condition.evaluate(40)).toBe(true);
      expect(condition.evaluate(60)).toBe(false);
    });

    it("should return true for IS_NULL when value is null", () => {
      const condition = AlertCondition.create({
        ...validProps,
        operator: ConditionOperator.IS_NULL,
      });
      expect(condition.evaluate(null)).toBe(true);
      expect(condition.evaluate(0)).toBe(false);
    });

    it("should return false when value is null and operator is not IS_NULL/IS_NOT_NULL", () => {
      const condition = AlertCondition.create(validProps);
      expect(condition.evaluate(null)).toBe(false);
    });
  });

  describe("toJSON() / fromJSON()", () => {
    it("should round-trip through JSON", () => {
      const condition = AlertCondition.create(validProps);
      const json = condition.toJSON();
      const restored = AlertCondition.fromJSON(json);
      expect(restored.getMetric()).toBe(condition.getMetric());
      expect(restored.getThreshold()).toBe(condition.getThreshold());
    });
  });

  describe("describe()", () => {
    it("should return a human-readable description", () => {
      const condition = AlertCondition.create(validProps);
      const description = condition.describe();
      expect(description).toContain("system_cpu_usage_percent");
      expect(description).toContain("80");
      expect(description).toContain("5m");
    });
  });
});
