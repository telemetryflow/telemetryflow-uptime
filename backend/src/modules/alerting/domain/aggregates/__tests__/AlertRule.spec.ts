import { AlertRule, AlertRuleState } from "../AlertRule";
import {
  AlertSeverity,
  ConditionAggregation,
  ConditionOperator,
  AlertPriority,
  AlertPriorityLevel,
  AlertPolicy,
  AlertTag,
  AlertTagCategory,
} from "../../value-objects";

const baseCondition = {
  metric: "system_cpu_usage_percent",
  aggregation: ConditionAggregation.AVG,
  operator: ConditionOperator.GREATER_THAN,
  threshold: 80,
  duration: "5m",
};

const createParams = {
  organizationId: "org-123",
  name: "High CPU Alert",
  createdBy: "user-abc",
  severity: AlertSeverity.WARNING,
  conditions: [baseCondition],
};

describe("AlertRule", () => {
  describe("create()", () => {
    it("should create an alert rule with default values", () => {
      const rule = AlertRule.create(createParams);

      expect(rule.getName()).toBe("High CPU Alert");
      expect(rule.getOrganizationId()).toBe("org-123");
      expect(rule.getSeverity()).toBe(AlertSeverity.WARNING);
      expect(rule.isEnabled()).toBe(true);
      expect(rule.getState()).toBe(AlertRuleState.OK);
      expect(rule.getEvaluationInterval()).toBe("1m");
      expect(rule.getForDuration()).toBe("5m");
    });

    it("should default severity to WARNING when not provided", () => {
      const rule = AlertRule.create({
        organizationId: "org-123",
        name: "Test",
        createdBy: "user-abc",
      });
      expect(rule.getSeverity()).toBe(AlertSeverity.WARNING);
    });

    it("should generate a unique non-empty ID", () => {
      const rule1 = AlertRule.create(createParams);
      const rule2 = AlertRule.create(createParams);
      expect(rule1.getId()).toBeTruthy();
      expect(rule1.getId()).not.toBe(rule2.getId());
    });

    it("should map conditions correctly", () => {
      const rule = AlertRule.create(createParams);
      const conditions = rule.getConditions();
      expect(conditions).toHaveLength(1);
      expect(conditions[0].metric).toBe("system_cpu_usage_percent");
    });
  });

  describe("update()", () => {
    it("should update provided fields and leave others unchanged", () => {
      const rule = AlertRule.create(createParams);
      const originalUpdatedAt = rule.getUpdatedAt();

      rule.update({ name: "New Name", severity: AlertSeverity.CRITICAL });

      expect(rule.getName()).toBe("New Name");
      expect(rule.getSeverity()).toBe(AlertSeverity.CRITICAL);
      expect(rule.getUpdatedAt().getTime()).toBeGreaterThanOrEqual(
        originalUpdatedAt.getTime(),
      );
    });

    it("should not change name when not provided", () => {
      const rule = AlertRule.create(createParams);
      rule.update({ severity: AlertSeverity.CRITICAL });
      expect(rule.getName()).toBe("High CPU Alert");
    });
  });

  describe("enable() / disable()", () => {
    it("should enable the rule", () => {
      const rule = AlertRule.create(createParams);
      rule.disable();
      rule.enable();
      expect(rule.isEnabled()).toBe(true);
    });

    it("should disable the rule and reset state to OK", () => {
      const rule = AlertRule.create(createParams);
      rule.disable();
      expect(rule.isEnabled()).toBe(false);
      expect(rule.getState()).toBe(AlertRuleState.OK);
    });
  });

  describe("evaluate()", () => {
    it("should trigger when all conditions match", () => {
      const rule = AlertRule.create(createParams); // cpu > 80
      const result = rule.evaluate({ system_cpu_usage_percent: 90 });
      expect(result.shouldTrigger).toBe(true);
      expect(result.matchedConditions).toContain(0);
    });

    it("should not trigger when no conditions match", () => {
      const rule = AlertRule.create(createParams);
      const result = rule.evaluate({ system_cpu_usage_percent: 50 });
      expect(result.shouldTrigger).toBe(false);
    });

    it("should not trigger when rule is disabled", () => {
      const rule = AlertRule.create(createParams);
      rule.disable();
      const result = rule.evaluate({ system_cpu_usage_percent: 99 });
      expect(result.shouldTrigger).toBe(false);
    });

    it("should not trigger when there are no conditions", () => {
      const rule = AlertRule.create({ ...createParams, conditions: [] });
      const result = rule.evaluate({});
      expect(result.shouldTrigger).toBe(false);
    });
  });

  describe("trigger()", () => {
    it("should set state to ALERTING and emit AlertTriggeredEvent", () => {
      const rule = AlertRule.create(createParams);
      rule.trigger("instance-001", 95, 80);

      expect(rule.getState()).toBe(AlertRuleState.ALERTING);
      expect(rule.domainEvents).toHaveLength(1);
    });
  });

  describe("markPending()", () => {
    it("should set state to PENDING when not already ALERTING", () => {
      const rule = AlertRule.create(createParams);
      rule.markPending();
      expect(rule.getState()).toBe(AlertRuleState.PENDING);
    });

    it("should not change state when already ALERTING", () => {
      const rule = AlertRule.create(createParams);
      rule.trigger("instance-001", 95, 80);
      rule.markPending();
      expect(rule.getState()).toBe(AlertRuleState.ALERTING);
    });
  });

  describe("resolve()", () => {
    it("should set state back to OK from ALERTING", () => {
      const rule = AlertRule.create(createParams);
      rule.trigger("instance-001", 95, 80);
      rule.resolve();
      expect(rule.getState()).toBe(AlertRuleState.OK);
    });

    it("should set state back to OK from PENDING", () => {
      const rule = AlertRule.create(createParams);
      rule.markPending();
      rule.resolve();
      expect(rule.getState()).toBe(AlertRuleState.OK);
    });
  });

  describe("getTimeWindow()", () => {
    it("should parse minutes correctly", () => {
      const rule = AlertRule.create({ ...createParams, forDuration: "10m" });
      expect(rule.getTimeWindow()).toBe(10);
    });

    it("should parse hours correctly", () => {
      const rule = AlertRule.create({ ...createParams, forDuration: "2h" });
      expect(rule.getTimeWindow()).toBe(120);
    });

    it("should parse seconds and round up to minutes", () => {
      const rule = AlertRule.create({ ...createParams, forDuration: "90s" });
      expect(rule.getTimeWindow()).toBe(2);
    });

    it("should return 5 as default when duration is invalid", () => {
      const rule = AlertRule.create({ ...createParams, forDuration: "bad" });
      expect(rule.getTimeWindow()).toBe(5);
    });
  });

  describe("clearEvents()", () => {
    it("should empty the domain events list", () => {
      const rule = AlertRule.create(createParams);
      rule.trigger("instance-001", 95, 80);
      expect(rule.domainEvents).toHaveLength(1);
      rule.clearEvents();
      expect(rule.domainEvents).toHaveLength(0);
    });
  });

  describe("comprehensive metadata (priority/policy/tags/impactedResources/caption)", () => {
    it("should default priority from severity when not provided", () => {
      const rule = AlertRule.create({
        ...createParams,
        severity: AlertSeverity.CRITICAL,
      });
      expect(rule.getPriority().toString()).toBe("P1");
    });

    it("should default priority to P3 for WARNING", () => {
      const rule = AlertRule.create(createParams);
      expect(rule.getPriority().toString()).toBe("P3");
    });

    it("should accept an explicit priority that overrides the severity default", () => {
      const rule = AlertRule.create({
        ...createParams,
        severity: AlertSeverity.INFO,
        priority: AlertPriorityLevel.P2,
      });
      expect(rule.getPriority().toString()).toBe("P2");
    });

    it("should default caption/policy/impactedResources/tags when not provided", () => {
      const rule = AlertRule.create(createParams);
      expect(rule.getCaption()).toBeUndefined();
      expect(rule.getPolicy()).toBeUndefined();
      expect(rule.getImpactedResources()).toEqual([]);
      expect(rule.getTags()).toEqual([]);
    });

    it("should store caption, policy, impactedResources and tags", () => {
      const rule = AlertRule.create({
        ...createParams,
        caption: "CPU saturation imminent",
        policy: {
          name: "Escalate to on-call",
          runbookUrl: "https://runbooks.example.com/cpu",
        },
        impactedResources: ["web-01", "web-02"],
        tags: [
          { key: "provider", value: "prometheus", category: AlertTagCategory.PROVIDER },
          { key: "env", value: "prod", category: AlertTagCategory.ENVIRONMENT },
        ],
      });
      expect(rule.getCaption()).toBe("CPU saturation imminent");
      expect(rule.getPolicy()?.getName()).toBe("Escalate to on-call");
      expect(rule.getImpactedResources()).toEqual(["web-01", "web-02"]);
      expect(rule.getTags()).toHaveLength(2);
      expect(rule.getTags()[0].getCategory()).toBe(AlertTagCategory.PROVIDER);
    });

    it("should reject an invalid policy via update()", () => {
      const rule = AlertRule.create(createParams);
      expect(() =>
        rule.update({ policy: { name: "", runbookUrl: "x" } }),
      ).toThrow();
    });

    it("should update priority/policy/tags/impactedResources/caption through update()", () => {
      const rule = AlertRule.create(createParams);
      rule.update({
        priority: AlertPriorityLevel.P4,
        caption: "new caption",
        policy: { name: "Updated Policy" },
        impactedResources: ["db-01"],
        tags: [{ key: "service", value: "api", category: AlertTagCategory.SERVICE }],
      });
      expect(rule.getPriority().toString()).toBe("P4");
      expect(rule.getCaption()).toBe("new caption");
      expect(rule.getPolicy()?.getName()).toBe("Updated Policy");
      expect(rule.getImpactedResources()).toEqual(["db-01"]);
      expect(rule.getTags()).toHaveLength(1);
    });

    it("should serialize comprehensive metadata via getComprehensiveMetadata()", () => {
      const rule = AlertRule.create({
        ...createParams,
        caption: "cap",
        policy: { name: "Pol" },
        impactedResources: ["host-1"],
        tags: [{ key: "env", value: "prod", category: AlertTagCategory.ENVIRONMENT }],
      });
      const meta = rule.getComprehensiveMetadata();
      expect(meta.priority).toBe("P3");
      expect(meta.severity).toBe(AlertSeverity.WARNING);
      expect(meta.caption).toBe("cap");
      expect(meta.policy?.name).toBe("Pol");
      expect(meta.impactedResources).toEqual(["host-1"]);
      expect(meta.tags).toHaveLength(1);
      expect(meta.tags[0].category).toBe(AlertTagCategory.ENVIRONMENT);
    });
  });
});
