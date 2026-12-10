import {
  QueryDefinition,
  QueryLanguage,
  AlertSourceType,
  QueryTarget,
} from "../QueryDefinition";
import { ConditionAggregation, ConditionOperator } from "../AlertCondition";

const sampleCondition = {
  metric: "cpu_usage",
  aggregation: ConditionAggregation.AVG,
  operator: ConditionOperator.GREATER_THAN,
  threshold: 80,
  duration: "5m",
};

describe("QueryDefinition", () => {
  describe("create()", () => {
    it("should create a TFQL query definition with a query string", () => {
      const qd = QueryDefinition.create({
        language: QueryLanguage.TFQL,
        query: "FETCH metrics WHERE name = 'cpu_usage'",
        sourceType: AlertSourceType.TFO_AGENT,
      });
      expect(qd.getLanguage()).toBe(QueryLanguage.TFQL);
      expect(qd.getQuery()).toBe("FETCH metrics WHERE name = 'cpu_usage'");
    });

    it("should create a condition-based query definition", () => {
      const qd = QueryDefinition.create({
        language: QueryLanguage.CONDITION,
        conditions: [sampleCondition],
        sourceType: AlertSourceType.PROMETHEUS,
      });
      expect(qd.isLegacyCondition()).toBe(true);
      expect(qd.getConditions()).toHaveLength(1);
    });

    it("should throw when language is missing", () => {
      expect(() =>
        QueryDefinition.create({
          language: "" as QueryLanguage,
          sourceType: AlertSourceType.PROMETHEUS,
        }),
      ).toThrow("Query language is required");
    });

    it("should throw when sourceType is missing", () => {
      expect(() =>
        QueryDefinition.create({
          language: QueryLanguage.TFQL,
          query: "FETCH metrics",
          sourceType: "" as AlertSourceType,
        }),
      ).toThrow("Source type is required");
    });

    it("should throw when condition-based query has no conditions", () => {
      expect(() =>
        QueryDefinition.create({
          language: QueryLanguage.CONDITION,
          conditions: [],
          sourceType: AlertSourceType.PROMETHEUS,
        }),
      ).toThrow("Conditions are required");
    });

    it("should throw when non-condition language has no query string", () => {
      expect(() =>
        QueryDefinition.create({
          language: QueryLanguage.PROMQL,
          sourceType: AlertSourceType.PROMETHEUS,
        }),
      ).toThrow("Query string is required");
    });
  });

  describe("fromTfql()", () => {
    it("should create a TFQL definition and detect target from FETCH clause", () => {
      const qd = QueryDefinition.fromTfql(
        "FETCH metrics WHERE name = 'cpu'",
        AlertSourceType.TFO_COLLECTOR,
      );
      expect(qd.isTfql()).toBe(true);
      expect(qd.getTarget()).toBe(QueryTarget.METRICS);
    });

    it("should throw when TFQL query is empty", () => {
      expect(() =>
        QueryDefinition.fromTfql("", AlertSourceType.TFO_AGENT),
      ).toThrow("TFQL query string is required");
    });
  });

  describe("fromPromql()", () => {
    it("should create a PromQL definition with METRICS target", () => {
      const qd = QueryDefinition.fromPromql(
        "rate(http_requests_total[5m])",
      );
      expect(qd.isPromql()).toBe(true);
      expect(qd.getTarget()).toBe(QueryTarget.METRICS);
      expect(qd.getSourceType()).toBe(AlertSourceType.PROMETHEUS);
    });

    it("should throw when PromQL string is empty", () => {
      expect(() => QueryDefinition.fromPromql("")).toThrow(
        "PromQL query string is required",
      );
    });
  });

  describe("fromConditions()", () => {
    it("should create a legacy condition query with at least one condition", () => {
      const qd = QueryDefinition.fromConditions([sampleCondition]);
      expect(qd.isLegacyCondition()).toBe(true);
      expect(qd.getConditions()).toHaveLength(1);
    });

    it("should throw when conditions array is empty", () => {
      expect(() => QueryDefinition.fromConditions([])).toThrow(
        "At least one condition is required",
      );
    });
  });

  describe("toTfql()", () => {
    it("should return the raw query for a TFQL definition", () => {
      const raw = "FETCH metrics WHERE name = 'cpu'";
      const qd = QueryDefinition.fromTfql(raw, AlertSourceType.TFO_AGENT);
      expect(qd.toTfql()).toBe(raw);
    });

    it("should convert legacy conditions to TFQL syntax", () => {
      const qd = QueryDefinition.fromConditions([sampleCondition]);
      const tfql = qd.toTfql();
      expect(tfql).toContain("FETCH metrics");
      expect(tfql).toContain("cpu_usage");
    });
  });

  describe("type checks", () => {
    it("isTfoAgent() should return true for TFO_AGENT source", () => {
      const qd = QueryDefinition.fromTfql(
        "FETCH metrics",
        AlertSourceType.TFO_AGENT,
      );
      expect(qd.isTfoAgent()).toBe(true);
    });

    it("isTfoCollector() should return true for TFO_COLLECTOR source", () => {
      const qd = QueryDefinition.fromTfql(
        "FETCH metrics",
        AlertSourceType.TFO_COLLECTOR,
      );
      expect(qd.isTfoCollector()).toBe(true);
    });
  });
});
