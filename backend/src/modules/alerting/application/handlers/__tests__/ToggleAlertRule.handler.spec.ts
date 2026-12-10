import { NotFoundException, ForbiddenException } from "@nestjs/common";
import {
  EnableAlertRuleHandler,
  DisableAlertRuleHandler,
} from "../ToggleAlertRule.handler";
import {
  EnableAlertRuleCommand,
  DisableAlertRuleCommand,
} from "../../commands/ToggleAlertRule.command";
import { IAlertRuleRepository } from "../../../domain/repositories/IAlertRuleRepository";
import { IAlertInstanceRepository } from "../../../domain/repositories/IAlertInstanceRepository";
import { AlertRule, AlertRuleState } from "../../../domain/aggregates/AlertRule";
import { AlertInstance } from "../../../domain/aggregates/AlertInstance";
import { AlertSeverity, ConditionAggregation, ConditionOperator } from "../../../domain/value-objects";

function makeRule(orgId = "org-001", enabled = true): AlertRule {
  const rule = AlertRule.create({
    organizationId: orgId,
    name: "CPU Alert",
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
  if (!enabled) rule.disable();
  return rule;
}

function makeInstance(ruleId: string): AlertInstance {
  return AlertInstance.create({
    alertRuleId: ruleId,
    organizationId: "org-001",
    severity: AlertSeverity.CRITICAL,
    title: "Firing",
    description: "Over threshold",
    currentValue: 90,
    threshold: 80,
  });
}

function buildRuleRepo(rule: AlertRule | null): jest.Mocked<IAlertRuleRepository> {
  return {
    findById: jest.fn().mockResolvedValue(rule),
    findByOrganization: jest.fn(),
    findEnabledByOrganization: jest.fn(),
    findByWorkspace: jest.fn(),
    findOrganizationsWithEnabledRules: jest.fn(),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn(),
    existsByName: jest.fn(),
  } as jest.Mocked<IAlertRuleRepository>;
}

function buildInstanceRepo(
  instances: AlertInstance[] = [],
): jest.Mocked<IAlertInstanceRepository> {
  return {
    findById: jest.fn(),
    findByFingerprint: jest.fn(),
    findSiblingsByFingerprint: jest.fn(),
    findActiveByAlertRule: jest.fn().mockResolvedValue(instances),
    findByOrganization: jest.fn(),
    findActiveByOrganization: jest.fn(),
    findByOrganizationAndDateRange: jest.fn(),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn(),
    countByStatus: jest.fn(),
    findSnapshotsOlderThan: jest.fn(),
  } as jest.Mocked<IAlertInstanceRepository>;
}

// ── EnableAlertRuleHandler ──────────────────────────────────────────────────

describe("EnableAlertRuleHandler", () => {
  it("should enable a disabled rule and persist it", async () => {
    // Arrange
    const rule = makeRule("org-001", false);
    const ruleRepo = buildRuleRepo(rule);
    const handler = new EnableAlertRuleHandler(ruleRepo);
    const command = new EnableAlertRuleCommand(rule.getId(), "org-001");

    // Act
    const dto = await handler.execute(command);

    // Assert
    expect(dto.enabled).toBe(true);
    expect(ruleRepo.save).toHaveBeenCalledWith(rule);
  });

  it("should throw NotFoundException when rule is not found", async () => {
    const ruleRepo = buildRuleRepo(null);
    const handler = new EnableAlertRuleHandler(ruleRepo);
    const command = new EnableAlertRuleCommand("bad-id", "org-001");
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it("should throw ForbiddenException when org does not match", async () => {
    const rule = makeRule("org-other");
    const ruleRepo = buildRuleRepo(rule);
    const handler = new EnableAlertRuleHandler(ruleRepo);
    const command = new EnableAlertRuleCommand(rule.getId(), "org-001");
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
  });
});

// ── DisableAlertRuleHandler ─────────────────────────────────────────────────

describe("DisableAlertRuleHandler", () => {
  it("should disable an enabled rule, persist it, and resolve active alerts", async () => {
    // Arrange
    const rule = makeRule("org-001", true);
    const instance = makeInstance(rule.getId());
    const ruleRepo = buildRuleRepo(rule);
    const instanceRepo = buildInstanceRepo([instance]);
    const handler = new DisableAlertRuleHandler(ruleRepo, instanceRepo);
    const command = new DisableAlertRuleCommand(rule.getId(), "org-001");

    // Act
    const dto = await handler.execute(command);

    // Assert
    expect(dto.enabled).toBe(false);
    expect(dto.state).toBe(AlertRuleState.OK);
    expect(ruleRepo.save).toHaveBeenCalledWith(rule);
    expect(instanceRepo.save).toHaveBeenCalledWith(instance);
    expect(instance.isResolved()).toBe(true);
  });

  it("should throw NotFoundException when rule is not found", async () => {
    const ruleRepo = buildRuleRepo(null);
    const instanceRepo = buildInstanceRepo();
    const handler = new DisableAlertRuleHandler(ruleRepo, instanceRepo);
    const command = new DisableAlertRuleCommand("bad-id", "org-001");
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it("should throw ForbiddenException when org does not match", async () => {
    const rule = makeRule("org-other");
    const ruleRepo = buildRuleRepo(rule);
    const instanceRepo = buildInstanceRepo();
    const handler = new DisableAlertRuleHandler(ruleRepo, instanceRepo);
    const command = new DisableAlertRuleCommand(rule.getId(), "org-001");
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
  });

  it("should resolve all active instances with 'Alert rule disabled' reason", async () => {
    // Arrange
    const rule = makeRule();
    const i1 = makeInstance(rule.getId());
    const i2 = makeInstance(rule.getId());
    const ruleRepo = buildRuleRepo(rule);
    const instanceRepo = buildInstanceRepo([i1, i2]);
    const handler = new DisableAlertRuleHandler(ruleRepo, instanceRepo);
    const command = new DisableAlertRuleCommand(rule.getId(), "org-001");

    // Act
    await handler.execute(command);

    // Assert
    expect(i1.getResolution()).toBe("Alert rule disabled");
    expect(i2.getResolution()).toBe("Alert rule disabled");
    expect(instanceRepo.save).toHaveBeenCalledTimes(2);
  });

  it("should succeed without saving instances when no active alerts exist", async () => {
    const rule = makeRule();
    const ruleRepo = buildRuleRepo(rule);
    const instanceRepo = buildInstanceRepo([]);
    const handler = new DisableAlertRuleHandler(ruleRepo, instanceRepo);
    const command = new DisableAlertRuleCommand(rule.getId(), "org-001");

    await handler.execute(command);

    expect(instanceRepo.save).not.toHaveBeenCalled();
  });
});
