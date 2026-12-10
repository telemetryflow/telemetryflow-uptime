import { NotFoundException, ForbiddenException } from "@nestjs/common";
import { GetAlertRuleHandler } from "../GetAlertRule.handler";
import { GetAlertRuleQuery } from "../../queries/GetAlertRule.query";
import { IAlertRuleRepository } from "../../../domain/repositories/IAlertRuleRepository";
import { AlertRule } from "../../../domain/aggregates/AlertRule";
import { AlertSeverity, ConditionAggregation, ConditionOperator } from "../../../domain/value-objects";

function makeRule(orgId = "org-001"): AlertRule {
  return AlertRule.create({
    organizationId: orgId,
    name: "CPU Alert",
    createdBy: "user-001",
    severity: AlertSeverity.WARNING,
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

function buildRepo(rule: AlertRule | null): jest.Mocked<IAlertRuleRepository> {
  return {
    findById: jest.fn().mockResolvedValue(rule),
    findByOrganization: jest.fn(),
    findEnabledByOrganization: jest.fn(),
    findByWorkspace: jest.fn(),
    findOrganizationsWithEnabledRules: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    existsByName: jest.fn(),
  } as jest.Mocked<IAlertRuleRepository>;
}

describe("GetAlertRuleHandler", () => {
  it("should return a DTO for an existing rule in the caller's org", async () => {
    // Arrange
    const rule = makeRule("org-001");
    const repo = buildRepo(rule);
    const handler = new GetAlertRuleHandler(repo);
    const query = new GetAlertRuleQuery(rule.getId(), "org-001");

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result.id).toBe(rule.getId());
    expect(result.name).toBe("CPU Alert");
    expect(result.organizationId).toBe("org-001");
  });

  it("should throw NotFoundException when rule does not exist", async () => {
    // Arrange
    const repo = buildRepo(null);
    const handler = new GetAlertRuleHandler(repo);
    const query = new GetAlertRuleQuery("non-existent", "org-001");

    // Act & Assert
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });

  it("should throw ForbiddenException when rule belongs to a different org", async () => {
    // Arrange
    const rule = makeRule("org-other");
    const repo = buildRepo(rule);
    const handler = new GetAlertRuleHandler(repo);
    const query = new GetAlertRuleQuery(rule.getId(), "org-001");

    // Act & Assert
    await expect(handler.execute(query)).rejects.toThrow(ForbiddenException);
  });

  it("should call findById with the correct ID", async () => {
    // Arrange
    const rule = makeRule();
    const repo = buildRepo(rule);
    const handler = new GetAlertRuleHandler(repo);
    const query = new GetAlertRuleQuery(rule.getId(), "org-001");

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.findById).toHaveBeenCalledWith(rule.getId());
    expect(repo.findById).toHaveBeenCalledTimes(1);
  });

  it("should return a DTO with correct severity and enabled flag", async () => {
    // Arrange
    const rule = makeRule();
    const repo = buildRepo(rule);
    const handler = new GetAlertRuleHandler(repo);
    const query = new GetAlertRuleQuery(rule.getId(), "org-001");

    // Act
    const dto = await handler.execute(query);

    // Assert
    expect(dto.severity).toBe(AlertSeverity.WARNING);
    expect(dto.enabled).toBe(true);
  });
});
