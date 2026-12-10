import { NotFoundException } from "@nestjs/common";
import { UpdateRecommendationStatusHandler } from "../UpdateRecommendationStatus.handler";
import { UpdateRecommendationStatusCommand } from "../UpdateRecommendationStatus.command";
import { CostRecommendation, type CostRecommendationProps } from "../../../domain/entities/CostRecommendation";

function makeRec(overrides: Partial<CostRecommendationProps> = {}): CostRecommendation {
  return new CostRecommendation({
    id: "rec-001",
    organizationId: "org-001",
    category: "rightsizing",
    title: "Downsize idle EC2 instances",
    affectedResources: [],
    status: "open",
    ...overrides,
  });
}

function makeMockRepo(rec: CostRecommendation | null = makeRec()) {
  return {
    findById: jest.fn().mockResolvedValue(rec),
    update: jest.fn().mockImplementation(async (r: CostRecommendation) => r),
    save: jest.fn(),
    findAll: jest.fn(),
    delete: jest.fn(),
  };
}

describe("UpdateRecommendationStatusHandler", () => {
  it("should throw NotFoundException when recommendation does not exist", async () => {
    // Arrange
    const repo = makeMockRepo(null);
    const handler = new UpdateRecommendationStatusHandler(repo as any);
    const cmd = new UpdateRecommendationStatusCommand("missing-id", "org-001", "accepted");

    // Act & Assert
    await expect(handler.execute(cmd)).rejects.toThrow(NotFoundException);
  });

  it("should call repo.findById with id and organizationId", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new UpdateRecommendationStatusHandler(repo as any);
    const cmd = new UpdateRecommendationStatusCommand("rec-001", "org-001", "accepted");

    // Act
    await handler.execute(cmd);

    // Assert
    expect(repo.findById).toHaveBeenCalledWith("rec-001", "org-001");
  });

  it("should set status to accepted", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new UpdateRecommendationStatusHandler(repo as any);
    const cmd = new UpdateRecommendationStatusCommand("rec-001", "org-001", "accepted");

    // Act
    const result = await handler.execute(cmd);

    // Assert
    expect(result.status).toBe("accepted");
  });

  it("should set status to dismissed", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new UpdateRecommendationStatusHandler(repo as any);
    const cmd = new UpdateRecommendationStatusCommand("rec-001", "org-001", "dismissed");

    // Act
    const result = await handler.execute(cmd);

    // Assert
    expect(result.status).toBe("dismissed");
  });

  it("should set status to implemented", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new UpdateRecommendationStatusHandler(repo as any);
    const cmd = new UpdateRecommendationStatusCommand("rec-001", "org-001", "implemented");

    // Act
    const result = await handler.execute(cmd);

    // Assert
    expect(result.status).toBe("implemented");
  });

  it("should call repo.update after changing status", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new UpdateRecommendationStatusHandler(repo as any);
    const cmd = new UpdateRecommendationStatusCommand("rec-001", "org-001", "accepted");

    // Act
    await handler.execute(cmd);

    // Assert
    expect(repo.update).toHaveBeenCalledTimes(1);
  });

  it("should propagate errors thrown by repo.update", async () => {
    // Arrange
    const repo = makeMockRepo();
    repo.update.mockRejectedValue(new Error("Update failed"));
    const handler = new UpdateRecommendationStatusHandler(repo as any);
    const cmd = new UpdateRecommendationStatusCommand("rec-001", "org-001", "accepted");

    // Act & Assert
    await expect(handler.execute(cmd)).rejects.toThrow("Update failed");
  });
});
