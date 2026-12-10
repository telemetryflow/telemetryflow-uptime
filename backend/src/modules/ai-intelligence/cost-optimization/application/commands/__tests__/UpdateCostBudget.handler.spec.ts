import { NotFoundException } from "@nestjs/common";
import { UpdateCostBudgetHandler } from "../UpdateCostBudget.handler";
import { UpdateCostBudgetCommand } from "../UpdateCostBudget.command";
import { CostBudget, type CostBudgetProps } from "../../../domain/aggregates/CostBudget";

function makeBudget(overrides: Partial<CostBudgetProps> = {}): CostBudget {
  return new CostBudget({
    id: "budget-001",
    organizationId: "org-001",
    name: "Original Name",
    amount: 5000,
    currency: "USD",
    period: "monthly",
    scope: {},
    thresholds: [{ level: "warning", percentage: 80 }],
    status: "ok",
    currentSpend: 0,
    isEnabled: true,
    ...overrides,
  });
}

function makeMockRepo(budget: CostBudget | null = makeBudget()) {
  return {
    findById: jest.fn().mockResolvedValue(budget),
    update: jest.fn().mockImplementation(async (b: CostBudget) => b),
    save: jest.fn(),
    findAll: jest.fn(),
    delete: jest.fn(),
  };
}

describe("UpdateCostBudgetHandler", () => {
  it("should throw NotFoundException when budget does not exist", async () => {
    // Arrange
    const repo = makeMockRepo(null);
    const handler = new UpdateCostBudgetHandler(repo as any);
    const cmd = new UpdateCostBudgetCommand("missing-id", "org-001");

    // Act & Assert
    await expect(handler.execute(cmd)).rejects.toThrow(NotFoundException);
  });

  it("should call repo.findById with id and organizationId", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new UpdateCostBudgetHandler(repo as any);
    const cmd = new UpdateCostBudgetCommand("budget-001", "org-001", "New Name");

    // Act
    await handler.execute(cmd);

    // Assert
    expect(repo.findById).toHaveBeenCalledWith("budget-001", "org-001");
  });

  it("should update the budget name when provided", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new UpdateCostBudgetHandler(repo as any);
    const cmd = new UpdateCostBudgetCommand("budget-001", "org-001", "Updated Name");

    // Act
    const result = await handler.execute(cmd);

    // Assert
    expect(result.name).toBe("Updated Name");
  });

  it("should update the budget amount when provided", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new UpdateCostBudgetHandler(repo as any);
    const cmd = new UpdateCostBudgetCommand("budget-001", "org-001", undefined, 9999);

    // Act
    const result = await handler.execute(cmd);

    // Assert
    expect(result.amount).toBe(9999);
  });

  it("should call repo.update after applying changes", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new UpdateCostBudgetHandler(repo as any);
    const cmd = new UpdateCostBudgetCommand("budget-001", "org-001", "New Name");

    // Act
    await handler.execute(cmd);

    // Assert
    expect(repo.update).toHaveBeenCalledTimes(1);
  });

  it("should disable budget when isEnabled is set to false", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new UpdateCostBudgetHandler(repo as any);
    const cmd = new UpdateCostBudgetCommand(
      "budget-001", "org-001", undefined, undefined, undefined, undefined, undefined, undefined, false,
    );

    // Act
    const result = await handler.execute(cmd);

    // Assert
    expect(result.isEnabled).toBe(false);
  });
});
