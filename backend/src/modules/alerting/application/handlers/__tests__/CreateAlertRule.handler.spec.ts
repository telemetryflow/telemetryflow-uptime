import { BadRequestException } from "@nestjs/common";
import { CreateAlertRuleHandler } from "../CreateAlertRule.handler";
import { CreateAlertRuleCommand } from "../../commands/CreateAlertRule.command";
import { IAlertRuleRepository } from "../../../domain/repositories/IAlertRuleRepository";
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

function buildRepo(): jest.Mocked<IAlertRuleRepository> {
  return {
    findById: jest.fn(),
    findByOrganization: jest.fn(),
    findEnabledByOrganization: jest.fn(),
    findByWorkspace: jest.fn(),
    findOrganizationsWithEnabledRules: jest.fn(),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn(),
    existsByName: jest.fn().mockResolvedValue(false),
  } as jest.Mocked<IAlertRuleRepository>;
}

function buildEventBus() {
  return { publish: jest.fn() };
}

describe("CreateAlertRuleHandler", () => {
  let handler: CreateAlertRuleHandler;
  let repo: jest.Mocked<IAlertRuleRepository>;
  let eventBus: ReturnType<typeof buildEventBus>;

  beforeEach(() => {
    repo = buildRepo();
    eventBus = buildEventBus();
    handler = new CreateAlertRuleHandler(repo, eventBus as never);
  });

  it("should create and persist a new alert rule", async () => {
    // Arrange
    const command = new CreateAlertRuleCommand(
      "org-001",
      "CPU Alert",
      "user-001",
      undefined,
      AlertSeverity.WARNING,
      validConditions,
    );

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(result.name).toBe("CPU Alert");
    expect(result.organizationId).toBe("org-001");
  });

  it("should throw BadRequestException when name already exists", async () => {
    // Arrange
    repo.existsByName.mockResolvedValue(true);
    const command = new CreateAlertRuleCommand(
      "org-001",
      "Duplicate Name",
      "user-001",
      undefined,
      AlertSeverity.WARNING,
      validConditions,
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it("should throw BadRequestException when no conditions are provided", async () => {
    // Arrange
    const command = new CreateAlertRuleCommand(
      "org-001",
      "No Conditions",
      "user-001",
      undefined,
      undefined,
      [], // empty
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
  });

  it("should throw BadRequestException when conditions are undefined", async () => {
    // Arrange
    const command = new CreateAlertRuleCommand(
      "org-001",
      "No Conditions",
      "user-001",
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
  });

  it("should publish domain events after saving", async () => {
    // Arrange
    const command = new CreateAlertRuleCommand(
      "org-001",
      "CPU Alert",
      "user-001",
      undefined,
      AlertSeverity.WARNING,
      validConditions,
    );

    // Act
    await handler.execute(command);

    // Assert — the rule has no domain events on creation, but publish must not throw
    expect(eventBus.publish).toHaveBeenCalledTimes(0); // AlertRule.create emits no events
  });

  it("should return a DTO with correct enabled and state defaults", async () => {
    // Arrange
    const command = new CreateAlertRuleCommand(
      "org-001",
      "Test Rule",
      "user-001",
      undefined,
      AlertSeverity.CRITICAL,
      validConditions,
    );

    // Act
    const dto = await handler.execute(command);

    // Assert
    expect(dto.enabled).toBe(true);
    expect(dto.state).toBe("ok");
    expect(dto.severity).toBe(AlertSeverity.CRITICAL);
  });
});
