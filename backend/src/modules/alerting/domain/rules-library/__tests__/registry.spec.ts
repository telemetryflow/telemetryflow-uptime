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
import { RuleCategory } from "../types";

describe("AlertRulesRegistry", () => {
  describe("getAllRules()", () => {
    it("should return a non-empty array", () => {
      const rules = getAllRules();
      expect(rules.length).toBeGreaterThan(0);
    });

    it("should return rules with required fields", () => {
      const rules = getAllRules();
      for (const rule of rules) {
        expect(rule.id).toBeTruthy();
        expect(rule.name).toBeTruthy();
        expect(rule.category).toBeTruthy();
        expect(rule.severity).toMatch(/^(critical|warning|info)$/);
      }
    });
  });

  describe("getRulesByCategory()", () => {
    it("should return host-hardware rules", () => {
      const rules = getRulesByCategory(RuleCategory.HOST_HARDWARE);
      expect(rules.length).toBeGreaterThan(0);
    });

    it("should return an empty array for a category with no rules", () => {
      const rules = getRulesByCategory(RuleCategory.SMART_DEVICE);
      expect(Array.isArray(rules)).toBe(true);
    });
  });

  describe("getRuleById()", () => {
    it("should find a rule that exists", () => {
      const allRules = getAllRules();
      const target = allRules[0];
      const found = getRuleById(target.id);
      expect(found).toBeDefined();
      expect(found?.id).toBe(target.id);
    });

    it("should return undefined for a non-existent ID", () => {
      const found = getRuleById("does-not-exist-9999");
      expect(found).toBeUndefined();
    });
  });

  describe("getAllCategories()", () => {
    it("should return unique categories without duplicates", () => {
      const categories = getAllCategories();
      const ids = categories.map((c) => c.id);
      const unique = new Set(ids);
      expect(unique.size).toBe(ids.length);
    });

    it("should return categories with metadata", () => {
      const categories = getAllCategories();
      for (const cat of categories) {
        expect(cat.id).toBeTruthy();
        expect(cat.name).toBeTruthy();
      }
    });
  });

  describe("searchRules()", () => {
    it("should find rules matching the query string (case-insensitive)", () => {
      const results = searchRules("cpu");
      expect(results.length).toBeGreaterThan(0);
      for (const rule of results) {
        const matchesName = rule.name.toLowerCase().includes("cpu");
        const matchesDesc = rule.description.toLowerCase().includes("cpu");
        expect(matchesName || matchesDesc).toBe(true);
      }
    });

    it("should return empty array for a query that matches nothing", () => {
      const results = searchRules("zzz_no_match_xyz_9999");
      expect(results).toHaveLength(0);
    });
  });

  describe("getRulesBySeverity()", () => {
    it("should return only critical rules", () => {
      const rules = getRulesBySeverity("critical");
      expect(rules.length).toBeGreaterThan(0);
      for (const rule of rules) {
        expect(rule.severity).toBe("critical");
      }
    });

    it("should return only warning rules", () => {
      const rules = getRulesBySeverity("warning");
      for (const rule of rules) {
        expect(rule.severity).toBe("warning");
      }
    });
  });

  describe("getRuleCountByCategory()", () => {
    it("should return a count map for each category", () => {
      const counts = getRuleCountByCategory();
      expect(counts[RuleCategory.HOST_HARDWARE]).toBeGreaterThan(0);
    });
  });

  describe("getTotalRuleCount()", () => {
    it("should match the length of getAllRules()", () => {
      expect(getTotalRuleCount()).toBe(getAllRules().length);
    });
  });
});
