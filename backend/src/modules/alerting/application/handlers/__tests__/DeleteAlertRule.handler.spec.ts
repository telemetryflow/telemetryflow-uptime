import { NotFoundException, ForbiddenException } from "@nestjs/common";
import { DeleteAlertRuleHandler } from "../DeleteAlertRule.handler";
import { DeleteAlertRuleCommand } from "../../commands/DeleteAlertRule.command";
import { IAlertRuleRepository } from "../../../domain/repositories/IAlertRuleRepository";
import { IAlertInstanceRepository } from "../../../domain/repositories/IAlertInstanceRepository";
import { AlertRule } from "../../../domain/aggregates/AlertRule";
import { AlertInstance } from "../../../domain/aggregates/AlertInstance";
import { AlertSeverity, ConditionAggregation, ConditionOperator } from "../../../domain/value-objects";

function makeRule(orgId = "org-001"): AlertRule {
  return AlertRule.create({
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
}

function makeInstance(ruleId: string): AlertInstance {
  return AlertInstance.create({
    alertRuleId: ruleId,
    organizationId: "org-001",
    severity: AlertSeverity.CRITICAL,
    title: "High CPU",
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
    save: jest.fn(),
    delete: jest.fn().mockResolvedValue(undefined),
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

describe("DeleteAlertRuleHandler", () => {
  it("should delete the rule and resolve active alert instances", async () => {
    // Arrange
    const rule = makeRule();
    const instance = makeInstance(rule.getId());
    const ruleRepo = buildRuleRepo(rule);
    const instanceRepo = buildInstanceRepo([instance]);
    const handler = new DeleteAlertRuleHandler(ruleRepo, instanceRepo);
    const command = new DeleteAlertRuleCommand(rule.getId(), "org-001");

    // Act
    await handler.execute(command);

    // Assert
    expect(instanceRepo.save).toHaveBeenCalledWith(instance);
    expect(ruleRepo.delete).toHaveBeenCalledWith(rule.getId());
    expect(instance.isResolved()).toBe(true);
  });

  it("should throw NotFoundException when rule does not exist", async () => {
    // Arrange
    const ruleRepo = buildRuleRepo(null);
    const instanceRepo = buildInstanceRepo();
    const handler = new DeleteAlertRuleHandler(ruleRepo, instanceRepo);
    const command = new DeleteAlertRuleCommand("non-existent", "org-001");

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    expect(ruleRepo.delete).not.toHaveBeenCalled();
  });

  it("should throw ForbiddenException when rule belongs to a different org", async () => {
    // Arrange
    const rule = makeRule("org-other");
    const ruleRepo = buildRuleRepo(rule);
    const instanceRepo = buildInstanceRepo();
    const handler = new DeleteAlertRuleHandler(ruleRepo, instanceRepo);
    const command = new DeleteAlertRuleCommand(rule.getId(), "org-001");

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
    expect(ruleRepo.delete).not.toHaveBeenCalled();
  });

  it("should succeed and not save instances when no active alerts exist", async () => {
    // Arrange
    const rule = makeRule();
    const ruleRepo = buildRuleRepo(rule);
    const instanceRepo = buildInstanceRepo([]);
    const handler = new DeleteAlertRuleHandler(ruleRepo, instanceRepo);
    const command = new DeleteAlertRuleCommand(rule.getId(), "org-001");

    // Act
    await handler.execute(command);

    // Assert
    expect(instanceRepo.save).not.toHaveBeenCalled();
    expect(ruleRepo.delete).toHaveBeenCalledWith(rule.getId());
  });

  it("should auto-resolve all active instances with 'Alert rule deleted' reason", async () => {
    // Arrange
    const rule = makeRule();
    const i1 = makeInstance(rule.getId());
    const i2 = makeInstance(rule.getId());
    const ruleRepo = buildRuleRepo(rule);
    const instanceRepo = buildInstanceRepo([i1, i2]);
    const handler = new DeleteAlertRuleHandler(ruleRepo, instanceRepo);
    const command = new DeleteAlertRuleCommand(rule.getId(), "org-001");

    // Act
    await handler.execute(command);

    // Assert
    expect(i1.getResolution()).toBe("Alert rule deleted");
    expect(i2.getResolution()).toBe("Alert rule deleted");
    expect(instanceRepo.save).toHaveBeenCalledTimes(2);
  });
});
