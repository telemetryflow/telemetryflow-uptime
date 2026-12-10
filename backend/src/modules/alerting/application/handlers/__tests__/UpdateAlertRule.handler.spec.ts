import { NotFoundException, ForbiddenException, BadRequestException } from "@nestjs/common";
import { UpdateAlertRuleHandler } from "../UpdateAlertRule.handler";
import { UpdateAlertRuleCommand } from "../../commands/UpdateAlertRule.command";
import { IAlertRuleRepository } from "../../../domain/repositories/IAlertRuleRepository";
import { AlertRule } from "../../../domain/aggregates/AlertRule";
import { AlertSeverity, ConditionAggregation, ConditionOperator } from "../../../domain/value-objects";

const validConditions = [
  {
    metric: "cpu",
    aggregation: ConditionAggregation.AVG,
    operator: ConditionOperator.GREATER_THAN,
    threshold: 80,
    duration: "5m",
  },
];

function makeRule(name = "Original Name", orgId = "org-001"): AlertRule {
  return AlertRule.create({
    organizationId: orgId,
    name,
    createdBy: "user-001",
    conditions: validConditions,
  });
}

function buildRepo(rule: AlertRule | null = null): jest.Mocked<IAlertRuleRepository> {
  return {
    findById: jest.fn().mockResolvedValue(rule),
    findByOrganization: jest.fn(),
    findEnabledByOrganization: jest.fn(),
    findByWorkspace: jest.fn(),
    findOrganizationsWithEnabledRules: jest.fn(),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn(),
    existsByName: jest.fn().mockResolvedValue(false),
  } as jest.Mocked<IAlertRuleRepository>;
}

describe("UpdateAlertRuleHandler", () => {
  it("should update name and severity successfully", async () => {
    // Arrange
    const rule = makeRule();
    const repo = buildRepo(rule);
    const handler = new UpdateAlertRuleHandler(repo);
    const command = new UpdateAlertRuleCommand(
      rule.getId(),
      "org-001",
      "New Name",
      undefined,
      AlertSeverity.CRITICAL,
    );

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result.name).toBe("New Name");
    expect(result.severity).toBe(AlertSeverity.CRITICAL);
    expect(repo.save).toHaveBeenCalledWith(rule);
  });

  it("should throw NotFoundException when rule does not exist", async () => {
    // Arrange
    const repo = buildRepo(null);
    const handler = new UpdateAlertRuleHandler(repo);
    const command = new UpdateAlertRuleCommand("non-existent", "org-001");

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it("should throw ForbiddenException when rule belongs to a different org", async () => {
    // Arrange
    const rule = makeRule("Test", "org-other");
    const repo = buildRepo(rule);
    const handler = new UpdateAlertRuleHandler(repo);
    const command = new UpdateAlertRuleCommand(rule.getId(), "org-001");

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
  });

  it("should throw BadRequestException when new name already exists", async () => {
    // Arrange
    const rule = makeRule("Original Name");
    const repo = buildRepo(rule);
    repo.existsByName.mockResolvedValue(true);
    const handler = new UpdateAlertRuleHandler(repo);
    const command = new UpdateAlertRuleCommand(
      rule.getId(),
      "org-001",
      "Duplicate Name",
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it("should not check for duplicate when name is unchanged", async () => {
    // Arrange
    const rule = makeRule("Same Name");
    const repo = buildRepo(rule);
    const handler = new UpdateAlertRuleHandler(repo);
    const command = new UpdateAlertRuleCommand(
      rule.getId(),
      "org-001",
      "Same Name",
    );

    // Act
    await handler.execute(command);

    // Assert
    expect(repo.existsByName).not.toHaveBeenCalled();
  });

  it("should persist updated rule and return DTO", async () => {
    // Arrange
    const rule = makeRule();
    const repo = buildRepo(rule);
    const handler = new UpdateAlertRuleHandler(repo);
    const command = new UpdateAlertRuleCommand(
      rule.getId(),
      "org-001",
      undefined,
      "Updated description",
    );

    // Act
    const dto = await handler.execute(command);

    // Assert
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(dto.id).toBe(rule.getId());
  });
});
