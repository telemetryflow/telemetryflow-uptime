import { DeleteCostBudgetHandler } from "../DeleteCostBudget.handler";
import { DeleteCostBudgetCommand } from "../DeleteCostBudget.command";

function makeMockRepo() {
  return {
    delete: jest.fn().mockResolvedValue(undefined),
    findById: jest.fn(),
    findAll: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
  };
}

describe("DeleteCostBudgetHandler", () => {
  it("should call repo.delete with the correct id and organizationId", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new DeleteCostBudgetHandler(repo as any);
    const cmd = new DeleteCostBudgetCommand("budget-001", "org-001");

    // Act
    await handler.execute(cmd);

    // Assert
    expect(repo.delete).toHaveBeenCalledWith("budget-001", "org-001");
  });

  it("should call repo.delete exactly once", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new DeleteCostBudgetHandler(repo as any);
    const cmd = new DeleteCostBudgetCommand("budget-002", "org-002");

    // Act
    await handler.execute(cmd);

    // Assert
    expect(repo.delete).toHaveBeenCalledTimes(1);
  });

  it("should resolve without returning a value (void)", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new DeleteCostBudgetHandler(repo as any);
    const cmd = new DeleteCostBudgetCommand("budget-003", "org-001");

    // Act & Assert
    await expect(handler.execute(cmd)).resolves.toBeUndefined();
  });

  it("should propagate errors from the repository", async () => {
    // Arrange
    const repo = makeMockRepo();
    repo.delete.mockRejectedValue(new Error("DB failure"));
    const handler = new DeleteCostBudgetHandler(repo as any);
    const cmd = new DeleteCostBudgetCommand("budget-001", "org-001");

    // Act & Assert
    await expect(handler.execute(cmd)).rejects.toThrow("DB failure");
  });

  it("should not call any other repo method besides delete", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new DeleteCostBudgetHandler(repo as any);
    const cmd = new DeleteCostBudgetCommand("budget-001", "org-001");

    // Act
    await handler.execute(cmd);

    // Assert
    expect(repo.findById).not.toHaveBeenCalled();
    expect(repo.save).not.toHaveBeenCalled();
    expect(repo.update).not.toHaveBeenCalled();
  });
});
