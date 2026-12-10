import { UpdatePolicyHandler } from "../UpdatePolicy.handler";
import { UpdatePolicyCommand } from "../../commands/UpdatePolicy.command";
import {
  IDataMaskingPolicyRepository,
} from "../../../domain/repositories/IDataMaskingPolicyRepository";
import { ICacheService } from "@/shared/cache/interfaces/cache.interface";
import { NotFoundException } from "@nestjs/common";
import { DataMaskingPolicy } from "../../../domain/aggregates/DataMaskingPolicy";
import { PolicyResponseDto } from "../../dto/PolicyResponse.dto";
import { MatchType, MaskType, TargetField, BuiltinPattern } from "../../../domain/value-objects/MaskingRule";

const makeExisting = (orgId = "org-1"): DataMaskingPolicy =>
  new DataMaskingPolicy({
    id: "policy-1",
    organizationId: orgId,
    name: "Old Name",
    description: "Old description",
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
  delete: jest.fn(),
});

describe("UpdatePolicyHandler", () => {
  let handler: UpdatePolicyHandler;
  let repository: jest.Mocked<IDataMaskingPolicyRepository>;
  let cache: jest.Mocked<ICacheService>;

  beforeEach(() => {
    repository = makeMockRepo();
    cache = makeMockCache();
    handler = new UpdatePolicyHandler(repository as any, cache as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("should throw NotFoundException when the policy does not exist", async () => {
    // Arrange
    repository.findById.mockResolvedValue(null);
    const command = new UpdatePolicyCommand("policy-1", "org-1", "user-2");

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it("should throw NotFoundException when the policy belongs to a different org", async () => {
    // Arrange
    repository.findById.mockResolvedValue(makeExisting("org-other"));
    const command = new UpdatePolicyCommand("policy-1", "org-1", "user-2");

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it("should save a new DataMaskingPolicy aggregate with the updated name", async () => {
    // Arrange
    const existing = makeExisting();
    repository.findById.mockResolvedValue(existing);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const command = new UpdatePolicyCommand("policy-1", "org-1", "user-2", "New Name");

    // Act
    await handler.execute(command);

    // Assert
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    expect(saved.name).toBe("New Name");
    expect(saved.id).toBe("policy-1");
    expect(saved.organizationId).toBe("org-1");
  });

  it("should preserve the existing name when command.name is undefined", async () => {
    // Arrange
    const existing = makeExisting();
    repository.findById.mockResolvedValue(existing);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const command = new UpdatePolicyCommand("policy-1", "org-1", "user-2");

    // Act
    await handler.execute(command);

    // Assert
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    expect(saved.name).toBe("Old Name");
  });

  it("should preserve existing description when command.description is undefined", async () => {
    // Arrange
    const existing = makeExisting();
    repository.findById.mockResolvedValue(existing);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const command = new UpdatePolicyCommand("policy-1", "org-1", "user-2", undefined, undefined);

    // Act
    await handler.execute(command);

    // Assert
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    expect(saved.description).toBe("Old description");
  });

  it("should update description to an explicit value when command.description is provided", async () => {
    // Arrange
    const existing = makeExisting();
    repository.findById.mockResolvedValue(existing);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const command = new UpdatePolicyCommand("policy-1", "org-1", "user-2", undefined, "New desc");

    // Act
    await handler.execute(command);

    // Assert
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    expect(saved.description).toBe("New desc");
  });

  it("should set the updatedBy field to the command updatedBy value", async () => {
    // Arrange
    const existing = makeExisting();
    repository.findById.mockResolvedValue(existing);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const command = new UpdatePolicyCommand("policy-1", "org-1", "user-updater");

    // Act
    await handler.execute(command);

    // Assert
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    expect(saved.updatedBy).toBe("user-updater");
  });

  it("should invalidate the org-level masking policies cache after save", async () => {
    // Arrange
    const existing = makeExisting();
    repository.findById.mockResolvedValue(existing);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const command = new UpdatePolicyCommand("policy-1", "org-1", "user-2");

    // Act
    await handler.execute(command);

    // Assert
    expect(cache.delete).toHaveBeenCalledWith("masking_policies:org-1");
  });

  it("should return a PolicyResponseDto from PolicyResponseDto.fromDomain", async () => {
    // Arrange
    const existing = makeExisting();
    repository.findById.mockResolvedValue(existing);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const fakeDto = { id: "policy-1" } as any;
    jest.spyOn(PolicyResponseDto, "fromDomain").mockReturnValue(fakeDto);
    const command = new UpdatePolicyCommand("policy-1", "org-1", "user-2");

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result).toBe(fakeDto);
  });
});
