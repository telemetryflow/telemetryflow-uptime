/**
 * Contract tests for IAlertRuleRepository.
 *
 * These tests verify that a mock implementation satisfies the interface contract
 * without touching a real database. They also serve as living documentation
 * of expected repository behaviour.
 */

import { IAlertRuleRepository } from "../IAlertRuleRepository";
import { AlertRule, AlertRuleState } from "../../aggregates/AlertRule";
import {
  AlertSeverity,
  ConditionAggregation,
  ConditionOperator,
} from "../../value-objects";

// Minimal in-memory stub that satisfies the interface
function buildMockRepo(): jest.Mocked<IAlertRuleRepository> {
  return {
    findById: jest.fn(),
    findByOrganization: jest.fn(),
    findEnabledByOrganization: jest.fn(),
    findByWorkspace: jest.fn(),
    findOrganizationsWithEnabledRules: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    existsByName: jest.fn(),
  } as jest.Mocked<IAlertRuleRepository>;
}

function makeRule(name = "CPU Alert"): AlertRule {
  return AlertRule.create({
    organizationId: "org-001",
    name,
    createdBy: "user-001",
    conditions: [
      {
        metric: "cpu",
        aggregation: ConditionAggregation.AVG,
        operator: ConditionOperator.GREATER_THAN,
        threshold: 80,
        duration: "5m",
      },
    ],
  });
}

describe("IAlertRuleRepository contract", () => {
  let repo: jest.Mocked<IAlertRuleRepository>;

  beforeEach(() => {
    repo = buildMockRepo();
  });

  describe("findById()", () => {
    it("should return an AlertRule when one exists", async () => {
      const rule = makeRule();
      repo.findById.mockResolvedValue(rule);

      const result = await repo.findById(rule.getId());

      expect(result).toBe(rule);
      expect(repo.findById).toHaveBeenCalledWith(rule.getId());
    });

    it("should return null when no rule is found", async () => {
      repo.findById.mockResolvedValue(null);
      const result = await repo.findById("non-existent");
      expect(result).toBeNull();
    });
  });

  describe("findByOrganization()", () => {
    it("should return paginated items and total count", async () => {
      const rule = makeRule();
      repo.findByOrganization.mockResolvedValue({ items: [rule], total: 1 });

      const result = await repo.findByOrganization("org-001", {
        page: 1,
        pageSize: 10,
      });

      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
    });
  });

  describe("findEnabledByOrganization()", () => {
    it("should return only enabled rules", async () => {
      const rule = makeRule();
      repo.findEnabledByOrganization.mockResolvedValue([rule]);

      const result = await repo.findEnabledByOrganization("org-001");

      expect(result).toHaveLength(1);
      expect(result[0].isEnabled()).toBe(true);
    });
  });

  describe("existsByName()", () => {
    it("should return true when a rule with that name already exists", async () => {
      repo.existsByName.mockResolvedValue(true);
      const exists = await repo.existsByName("org-001", "CPU Alert");
      expect(exists).toBe(true);
    });

    it("should return false when name is unique", async () => {
      repo.existsByName.mockResolvedValue(false);
      const exists = await repo.existsByName("org-001", "Unique Name");
      expect(exists).toBe(false);
    });
  });

  describe("save()", () => {
    it("should be called with the alert rule", async () => {
      repo.save.mockResolvedValue(undefined);
      const rule = makeRule();
      await repo.save(rule);
      expect(repo.save).toHaveBeenCalledWith(rule);
    });
  });

  describe("delete()", () => {
    it("should be called with the rule ID", async () => {
      repo.delete.mockResolvedValue(undefined);
      await repo.delete("rule-001");
      expect(repo.delete).toHaveBeenCalledWith("rule-001");
    });
  });

  describe("findOrganizationsWithEnabledRules()", () => {
    it("should return a list of organization IDs", async () => {
      repo.findOrganizationsWithEnabledRules.mockResolvedValue([
        "org-001",
        "org-002",
      ]);
      const result = await repo.findOrganizationsWithEnabledRules();
      expect(result).toEqual(["org-001", "org-002"]);
    });
  });
});
