import {
  getRulesByCategory,
  getAllRules,
  getRuleById,
  getAllCategories,
  searchRules,
  getRulesBySeverity,
  getRuleCountByCategory,
  getTotalRuleCount,
} from "../registry";
import { AlertSourceType, QueryLanguage, RuleCategory } from "../types";

describe("AlertRulesRegistry (TFO-Uptime scope)", () => {
  describe("getAllRules()", () => {
    it("returns the uptime, ssl and status-page templates", () => {
      expect(getAllRules().length).toBe(11);
    });

    it("returns rules with required fields", () => {
      for (const rule of getAllRules()) {
        expect(rule.id).toBeTruthy();
        expect(rule.name).toBeTruthy();
        expect(rule.category).toBeTruthy();
        expect(rule.severity).toMatch(/^(critical|warning|info)$/);
        expect(rule.conditions.length).toBeGreaterThan(0);
      }
    });

    it("only uses condition-based rules scoped to uptime / status-page sources", () => {
      for (const rule of getAllRules()) {
        expect(rule.queryLanguage).toBe(QueryLanguage.CONDITION);
        expect([AlertSourceType.UPTIME, AlertSourceType.STATUS_PAGE]).toContain(
          rule.sourceType,
        );
      }
    });

    it("has unique rule ids", () => {
      const ids = getAllRules().map((r) => r.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  describe("getRulesByCategory()", () => {
    it.each([
      [RuleCategory.UPTIME, 5],
      [RuleCategory.SSL_TLS, 3],
      [RuleCategory.STATUS_PAGE, 3],
    ])("returns the %s rules", (category, count) => {
      expect(getRulesByCategory(category)).toHaveLength(count);
    });

    it("keeps category metadata ruleCount in sync with the rules", () => {
      const counts = getRuleCountByCategory();
      for (const category of getAllCategories()) {
        expect(category.ruleCount).toBe(counts[category.id]);
      }
    });
  });

  describe("getRuleById()", () => {
    it("finds a rule that exists", () => {
      expect(getRuleById("uptime-monitor-down")?.name).toBe("Monitor Down");
    });

    it("returns undefined for a non-existent id", () => {
      expect(getRuleById("does-not-exist-9999")).toBeUndefined();
    });
  });

  describe("getAllCategories()", () => {
    it("returns the three unique categories", () => {
      const ids = getAllCategories().map((c) => c.id);
      expect(ids.sort()).toEqual(
        [RuleCategory.SSL_TLS, RuleCategory.STATUS_PAGE, RuleCategory.UPTIME].sort(),
      );
    });
  });

  describe("searchRules()", () => {
    it("matches by name (case-insensitive)", () => {
      expect(searchRules("ssl certificate").length).toBe(3);
    });

    it("returns nothing for an unknown query", () => {
      expect(searchRules("zzzz-no-match")).toEqual([]);
    });
  });

  describe("getRulesBySeverity()", () => {
    it("partitions rules by severity", () => {
      const total =
        getRulesBySeverity("critical").length +
        getRulesBySeverity("warning").length +
        getRulesBySeverity("info").length;
      expect(total).toBe(getTotalRuleCount());
    });
  });
});
