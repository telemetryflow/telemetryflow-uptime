import { CreateCostBudgetHandler } from "../CreateCostBudget.handler";
import { CreateCostBudgetCommand } from "../CreateCostBudget.command";
import { CostBudget } from "../../../domain/aggregates/CostBudget";
import { COST_BUDGET_REPOSITORY } from "../../../domain/repositories/ICostBudgetRepository";

jest.mock("crypto", () => ({
  randomUUID: jest.fn().mockReturnValue("generated-uuid"),
}));

function makeMockRepo() {
  return {
    save: jest.fn().mockImplementation(async (b: CostBudget) => b),
    findById: jest.fn(),
    findAll: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
}

describe("CreateCostBudgetHandler", () => {
  let handler: CreateCostBudgetHandler;
  let repo: ReturnType<typeof makeMockRepo>;

  beforeEach(() => {
    repo = makeMockRepo();
    handler = new CreateCostBudgetHandler(repo as any);
  });

  it("should call repo.save and return a CostBudget", async () => {
    // Arrange
    const cmd = new CreateCostBudgetCommand(
      "org-001", undefined, "Q3 Budget", 10000, "USD", "monthly", {}, [],
    );

    // Act
    const result = await handler.execute(cmd);

    // Assert
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(result).toBeInstanceOf(CostBudget);
  });

  it("should set the id via randomUUID", async () => {
    const cmd = new CreateCostBudgetCommand(
      "org-001", undefined, "Budget", 5000, "USD", "monthly", {}, [],
    );
    const result = await handler.execute(cmd);
    expect(result.id).toBe("generated-uuid");
  });

  it("should default currency to USD when not provided", async () => {
    const cmd = new CreateCostBudgetCommand(
      "org-001", undefined, "Budget", 1000, undefined as any, "monthly", {}, [],
    );
    const result = await handler.execute(cmd);
    expect(result.currency).toBe("USD");
  });

  it("should default thresholds when not provided", async () => {
    const cmd = new CreateCostBudgetCommand(
      "org-001", undefined, "Budget", 1000, "USD", "monthly", {}, undefined as any,
    );
    const result = await handler.execute(cmd);
    expect(result.thresholds).toEqual([
      { level: "warning", percentage: 80 },
      { level: "critical", percentage: 100 },
    ]);
  });

  it("should default scope to {} when not provided", async () => {
    const cmd = new CreateCostBudgetCommand(
      "org-001", undefined, "Budget", 1000, "USD", "monthly", undefined as any, [],
    );
    const result = await handler.execute(cmd);
    expect(result.scope).toEqual({});
  });

  it("should set initial status to ok", async () => {
    const cmd = new CreateCostBudgetCommand(
      "org-001", undefined, "Budget", 1000, "USD", "monthly", {}, [],
    );
    const result = await handler.execute(cmd);
    expect(result.status).toBe("ok");
  });

  it("should forward organizationId from command", async () => {
    const cmd = new CreateCostBudgetCommand(
      "org-XYZ", "ws-001", "Budget", 1000, "USD", "monthly", {}, [],
    );
    const result = await handler.execute(cmd);
    expect(result.organizationId).toBe("org-XYZ");
    expect(result.workspaceId).toBe("ws-001");
  });
});
