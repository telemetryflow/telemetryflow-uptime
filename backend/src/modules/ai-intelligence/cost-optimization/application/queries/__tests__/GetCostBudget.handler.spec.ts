import { NotFoundException } from "@nestjs/common";
import { GetCostBudgetHandler } from "../GetCostBudget.handler";
import { GetCostBudgetQuery } from "../GetCostBudget.query";
import { CostBudget } from "../../../domain/aggregates/CostBudget";

function makeBudget(): CostBudget {
  return new CostBudget({
    id: "budget-001",
    organizationId: "org-001",
    name: "Annual Infrastructure Budget",
    amount: 50000,
    currency: "USD",
    period: "yearly",
    scope: {},
    thresholds: [{ level: "warning", percentage: 80 }],
    status: "ok",
    currentSpend: 12000,
    isEnabled: true,
  });
}

function makeMockRepo(budget: CostBudget | null = makeBudget()) {
  return {
    findById: jest.fn().mockResolvedValue(budget),
    findAll: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
}

describe("GetCostBudgetHandler", () => {
  it("should throw NotFoundException when budget is not found", async () => {
    // Arrange
    const repo = makeMockRepo(null);
    const handler = new GetCostBudgetHandler(repo as any);
    const query = new GetCostBudgetQuery("missing-id", "org-001");

    // Act & Assert
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });

  it("should call repo.findById with id and organizationId", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new GetCostBudgetHandler(repo as any);
    const query = new GetCostBudgetQuery("budget-001", "org-001");

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.findById).toHaveBeenCalledWith("budget-001", "org-001");
  });

  it("should return the CostBudget when found", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new GetCostBudgetHandler(repo as any);
    const query = new GetCostBudgetQuery("budget-001", "org-001");

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result).toBeInstanceOf(CostBudget);
    expect(result.id).toBe("budget-001");
  });

  it("should return the budget with correct organizationId", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new GetCostBudgetHandler(repo as any);
    const query = new GetCostBudgetQuery("budget-001", "org-001");

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result.organizationId).toBe("org-001");
  });

  it("should call findById exactly once", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new GetCostBudgetHandler(repo as any);
    const query = new GetCostBudgetQuery("budget-001", "org-001");

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.findById).toHaveBeenCalledTimes(1);
  });

  it("should propagate repository errors", async () => {
    // Arrange
    const repo = makeMockRepo();
    repo.findById.mockRejectedValue(new Error("Connection timeout"));
    const handler = new GetCostBudgetHandler(repo as any);
    const query = new GetCostBudgetQuery("budget-001", "org-001");

    // Act & Assert
    await expect(handler.execute(query)).rejects.toThrow("Connection timeout");
  });
});
