import {
  QueryDefinition,
  QueryLanguage,
  AlertSourceType,
  QueryTarget,
  QUERY_TARGET_VALUES,
  ALERT_SOURCE_TYPE_VALUES,
} from "../QueryDefinition";
import { ConditionAggregation, ConditionOperator } from "../AlertCondition";

const sampleCondition = {
  metric: "uptime_availability_percent",
  aggregation: ConditionAggregation.MIN,
  operator: ConditionOperator.LESS_THAN,
  threshold: 99,
  duration: "5m",
};

describe("QueryDefinition", () => {
  describe("create()", () => {
    it("creates a condition-based query definition", () => {
      const qd = QueryDefinition.create({
        language: QueryLanguage.CONDITION,
        conditions: [sampleCondition],
        sourceType: AlertSourceType.UPTIME,
        target: QueryTarget.UPTIME,
      });
      expect(qd.getLanguage()).toBe(QueryLanguage.CONDITION);
      expect(qd.getConditions()).toHaveLength(1);
      expect(qd.getTarget()).toBe(QueryTarget.UPTIME);
    });

    it("throws when language is missing", () => {
      expect(() =>
        QueryDefinition.create({
          language: undefined as unknown as QueryLanguage,
          conditions: [sampleCondition],
          sourceType: AlertSourceType.UPTIME,
        }),
      ).toThrow();
    });

    it("throws when source type is missing", () => {
      expect(() =>
        QueryDefinition.create({
          language: QueryLanguage.CONDITION,
          conditions: [sampleCondition],
          sourceType: undefined as unknown as AlertSourceType,
        }),
      ).toThrow();
    });

    it("throws when there are no conditions", () => {
      expect(() =>
        QueryDefinition.create({
          language: QueryLanguage.CONDITION,
          conditions: [],
          sourceType: AlertSourceType.UPTIME,
        }),
      ).toThrow();
    });
  });

  describe("fromConditions()", () => {
    it("defaults to the uptime source and target", () => {
      const qd = QueryDefinition.fromConditions([sampleCondition]);
      expect(qd.getSourceType()).toBe(AlertSourceType.UPTIME);
      expect(qd.getTarget()).toBe(QueryTarget.UPTIME);
    });

    it("throws on an empty condition list", () => {
      expect(() => QueryDefinition.fromConditions([])).toThrow();
    });
  });

  describe("serialisation", () => {
    it("round-trips through toJSON()/fromJSON()", () => {
      const qd = QueryDefinition.fromConditions(
        [sampleCondition],
        AlertSourceType.STATUS_PAGE,
        QueryTarget.STATUS_PAGE,
      );
      const copy = QueryDefinition.fromJSON(qd.toJSON());
      expect(copy.getSourceType()).toBe(AlertSourceType.STATUS_PAGE);
      expect(copy.getTarget()).toBe(QueryTarget.STATUS_PAGE);
      expect(copy.getConditions()).toHaveLength(1);
    });

    it("describe() renders the conditions", () => {
      expect(QueryDefinition.fromConditions([sampleCondition]).describe()).toContain(
        "uptime_availability_percent",
      );
    });
  });

  describe("scope constants", () => {
    it("only allows uptime and status-page targets", () => {
      expect([...QUERY_TARGET_VALUES].sort()).toEqual(["status-page", "uptime"]);
    });

    it("allows uptime, status-page and custom sources", () => {
      expect([...ALERT_SOURCE_TYPE_VALUES].sort()).toEqual([
        "custom",
        "status-page",
        "uptime",
      ]);
    });
  });
});
