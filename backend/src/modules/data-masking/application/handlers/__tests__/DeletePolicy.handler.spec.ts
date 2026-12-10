import { DeletePolicyHandler } from "../DeletePolicy.handler";
import { DeletePolicyCommand } from "../../commands/DeletePolicy.command";
import {
  IDataMaskingPolicyRepository,
} from "../../../domain/repositories/IDataMaskingPolicyRepository";
import { ICacheService } from "@/shared/cache/interfaces/cache.interface";
import { NotFoundException } from "@nestjs/common";
import { DataMaskingPolicy } from "../../../domain/aggregates/DataMaskingPolicy";

const makeExisting = (orgId = "org-1"): DataMaskingPolicy =>
  new DataMaskingPolicy({
    id: "policy-1",
    organizationId: orgId,
    name: "Test Policy",
    enabled: true,
    rules: [],
    createdBy: "user-1",
    createdAt: new Date("2024-01-01T00:00:00Z"),
    updatedAt: new Date("2024-01-01T00:00:00Z"),
  });

const makeMockCache = (): jest.Mocked<ICacheService> =>
  ({
    get: jest.fn(),
    set: jest.fn(),
    delete: jest.fn().mockResolvedValue(undefined),
    deletePattern: jest.fn(),
    has: jest.fn(),
    getStats: jest.fn(),
    flush: jest.fn(),
    getOrSet: jest.fn(),
  }) as any;

const makeMockRepo = (): jest.Mocked<IDataMaskingPolicyRepository> => ({
  findById: jest.fn(),
  findByOrganization: jest.fn(),
  list: jest.fn(),
  save: jest.fn(),
  delete: jest.fn().mockResolvedValue(undefined),
});

describe("DeletePolicyHandler", () => {
  let handler: DeletePolicyHandler;
  let repository: jest.Mocked<IDataMaskingPolicyRepository>;
  let cache: jest.Mocked<ICacheService>;

  beforeEach(() => {
    repository = makeMockRepo();
    cache = makeMockCache();
    handler = new DeletePolicyHandler(repository as any, cache as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("should throw NotFoundException when the policy does not exist", async () => {
    // Arrange
    repository.findById.mockResolvedValue(null);
    const command = new DeletePolicyCommand("missing-id", "org-1");

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it("should throw NotFoundException when the policy belongs to a different org", async () => {
    // Arrange
    repository.findById.mockResolvedValue(makeExisting("org-other"));
    const command = new DeletePolicyCommand("policy-1", "org-1");

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it("should include the policy id in the NotFoundException message", async () => {
    // Arrange
    repository.findById.mockResolvedValue(null);
    const command = new DeletePolicyCommand("policy-xyz", "org-1");

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(/policy-xyz/);
  });

  it("should call repository.delete with the correct policy id", async () => {
    // Arrange
    repository.findById.mockResolvedValue(makeExisting());
    const command = new DeletePolicyCommand("policy-1", "org-1");

    // Act
    await handler.execute(command);

    // Assert
    expect(repository.delete).toHaveBeenCalledWith("policy-1");
    expect(repository.delete).toHaveBeenCalledTimes(1);
  });

  it("should invalidate the org-level masking policies cache after deletion", async () => {
    // Arrange
    repository.findById.mockResolvedValue(makeExisting("org-1"));
    const command = new DeletePolicyCommand("policy-1", "org-1");

    // Act
    await handler.execute(command);

    // Assert
    expect(cache.delete).toHaveBeenCalledWith("masking_policies:org-1");
  });

  it("should return undefined (void) on successful deletion", async () => {
    // Arrange
    repository.findById.mockResolvedValue(makeExisting());
    const command = new DeletePolicyCommand("policy-1", "org-1");

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result).toBeUndefined();
  });

  it("should not call repository.delete when the policy is not found", async () => {
    // Arrange
    repository.findById.mockResolvedValue(null);
    const command = new DeletePolicyCommand("missing-id", "org-1");

    // Act
    await handler.execute(command).catch(() => {});

    // Assert
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it("should not invalidate cache when the policy is not found", async () => {
    // Arrange
    repository.findById.mockResolvedValue(null);
    const command = new DeletePolicyCommand("missing-id", "org-1");

    // Act
    await handler.execute(command).catch(() => {});

    // Assert
    expect(cache.delete).not.toHaveBeenCalled();
  });
});
