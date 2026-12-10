import { NotFoundException, ForbiddenException } from "@nestjs/common";
import { ResolveAlertHandler } from "../ResolveAlert.handler";
import { ResolveAlertCommand } from "../../commands/ResolveAlert.command";
import { IAlertInstanceRepository } from "../../../domain/repositories/IAlertInstanceRepository";
import { AlertInstance, AlertInstanceStatus } from "../../../domain/aggregates/AlertInstance";
import { AlertSeverity } from "../../../domain/value-objects";

function makeInstance(orgId = "org-001"): AlertInstance {
  return AlertInstance.create({
    alertRuleId: "rule-001",
    organizationId: orgId,
    severity: AlertSeverity.CRITICAL,
    title: "High CPU",
    description: "Over threshold",
    currentValue: 95,
    threshold: 80,
  });
}

function buildInstanceRepo(
  instance: AlertInstance | null,
): jest.Mocked<IAlertInstanceRepository> {
  return {
    findById: jest.fn().mockResolvedValue(instance),
    findByFingerprint: jest.fn(),
    findSiblingsByFingerprint: jest.fn(),
    findActiveByAlertRule: jest.fn(),
    findByOrganization: jest.fn(),
    findActiveByOrganization: jest.fn(),
    findByOrganizationAndDateRange: jest.fn(),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn(),
    countByStatus: jest.fn(),
    findSnapshotsOlderThan: jest.fn(),
  } as jest.Mocked<IAlertInstanceRepository>;
}

function buildEventBus() {
  return { publish: jest.fn() };
}

describe("ResolveAlertHandler", () => {
  it("should resolve a firing alert instance manually", async () => {
    // Arrange
    const instance = makeInstance();
    const repo = buildInstanceRepo(instance);
    const eventBus = buildEventBus();
    const handler = new ResolveAlertHandler(repo, eventBus as never);
    const command = new ResolveAlertCommand(
      instance.getId(),
      "org-001",
      "user-abc",
      "Fixed the underlying issue",
    );

    // Act
    const dto = await handler.execute(command);

    // Assert
    expect(dto.status).toBe(AlertInstanceStatus.RESOLVED);
    expect(dto.resolvedBy).toBe("user-abc");
    expect(dto.resolution).toBe("Fixed the underlying issue");
    expect(repo.save).toHaveBeenCalledWith(instance);
  });

  it("should throw NotFoundException when instance does not exist", async () => {
    // Arrange
    const repo = buildInstanceRepo(null);
    const eventBus = buildEventBus();
    const handler = new ResolveAlertHandler(repo, eventBus as never);
    const command = new ResolveAlertCommand(
      "non-existent",
      "org-001",
      "user-abc",
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it("should throw ForbiddenException when instance belongs to a different org", async () => {
    // Arrange
    const instance = makeInstance("org-other");
    const repo = buildInstanceRepo(instance);
    const eventBus = buildEventBus();
    const handler = new ResolveAlertHandler(repo, eventBus as never);
    const command = new ResolveAlertCommand(
      instance.getId(),
      "org-001",
      "user-abc",
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it("should publish domain events after resolving", async () => {
    // Arrange
    const instance = makeInstance();
    const repo = buildInstanceRepo(instance);
    const eventBus = buildEventBus();
    const handler = new ResolveAlertHandler(repo, eventBus as never);
    const command = new ResolveAlertCommand(
      instance.getId(),
      "org-001",
      "user-abc",
    );

    // Act
    await handler.execute(command);

    // Assert — AlertResolvedEvent should have been published
    expect(eventBus.publish).toHaveBeenCalledTimes(1);
  });

  it("should clear domain events from the instance after publishing", async () => {
    // Arrange
    const instance = makeInstance();
    const repo = buildInstanceRepo(instance);
    const eventBus = buildEventBus();
    const handler = new ResolveAlertHandler(repo, eventBus as never);
    const command = new ResolveAlertCommand(
      instance.getId(),
      "org-001",
      "user-abc",
    );

    // Act
    await handler.execute(command);

    // Assert
    expect(instance.domainEvents).toHaveLength(0);
  });

  it("should return a DTO with endsAt set after resolution", async () => {
    // Arrange
    const instance = makeInstance();
    const repo = buildInstanceRepo(instance);
    const eventBus = buildEventBus();
    const handler = new ResolveAlertHandler(repo, eventBus as never);
    const command = new ResolveAlertCommand(
      instance.getId(),
      "org-001",
      "user-abc",
    );

    // Act
    const dto = await handler.execute(command);

    // Assert
    expect(dto.endsAt).toBeDefined();
    expect(dto.resolvedAt).toBeDefined();
  });
});
