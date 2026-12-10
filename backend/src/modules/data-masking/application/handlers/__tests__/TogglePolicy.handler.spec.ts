import { TogglePolicyHandler } from "../TogglePolicy.handler";
import { TogglePolicyCommand } from "../../commands/TogglePolicy.command";
import {
  IDataMaskingPolicyRepository,
} from "../../../domain/repositories/IDataMaskingPolicyRepository";
import { ICacheService } from "@/shared/cache/interfaces/cache.interface";
import { NotFoundException } from "@nestjs/common";
import { DataMaskingPolicy } from "../../../domain/aggregates/DataMaskingPolicy";
import { PolicyResponseDto } from "../../dto/PolicyResponse.dto";
import { MatchType, MaskType, TargetField, BuiltinPattern } from "../../../domain/value-objects/MaskingRule";

const makeExisting = (
  enabled = true,
  orgId = "org-1",
): DataMaskingPolicy =>
  new DataMaskingPolicy({
    id: "policy-1",
    organizationId: orgId,
    name: "Test Policy",
    description: "Some description",
    enabled,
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

describe("TogglePolicyHandler", () => {
  let handler: TogglePolicyHandler;
  let repository: jest.Mocked<IDataMaskingPolicyRepository>;
  let cache: jest.Mocked<ICacheService>;

  beforeEach(() => {
    repository = makeMockRepo();
    cache = makeMockCache();
    handler = new TogglePolicyHandler(repository as any, cache as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("should throw NotFoundException when the policy does not exist", async () => {
    // Arrange
    repository.findById.mockResolvedValue(null);
    const command = new TogglePolicyCommand("missing", "org-1", false, "user-2");

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it("should throw NotFoundException when the policy belongs to a different org", async () => {
    // Arrange
    repository.findById.mockResolvedValue(makeExisting(true, "org-other"));
    const command = new TogglePolicyCommand("policy-1", "org-1", false, "user-2");

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it("should save policy with enabled=false when toggling off an active policy", async () => {
    // Arrange
    const existing = makeExisting(true);
    repository.findById.mockResolvedValue(existing);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const command = new TogglePolicyCommand("policy-1", "org-1", false, "user-2");

    // Act
    await handler.execute(command);

    // Assert
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    expect(saved.enabled).toBe(false);
  });

  it("should save policy with enabled=true when re-activating a disabled policy", async () => {
    // Arrange
    const existing = makeExisting(false);
    repository.findById.mockResolvedValue(existing);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const command = new TogglePolicyCommand("policy-1", "org-1", true, "user-2");

    // Act
    await handler.execute(command);

    // Assert
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    expect(saved.enabled).toBe(true);
  });

  it("should preserve all immutable fields from the existing policy on the saved aggregate", async () => {
    // Arrange
    const existing = makeExisting(true);
    repository.findById.mockResolvedValue(existing);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const command = new TogglePolicyCommand("policy-1", "org-1", false, "user-2");

    // Act
    await handler.execute(command);

    // Assert
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    expect(saved.id).toBe("policy-1");
    expect(saved.organizationId).toBe("org-1");
    expect(saved.name).toBe("Test Policy");
    expect(saved.description).toBe("Some description");
    expect(saved.createdBy).toBe("user-1");
    expect(saved.createdAt).toEqual(new Date("2024-01-01T00:00:00Z"));
  });

  it("should set updatedBy to the command.updatedBy value", async () => {
    // Arrange
    const existing = makeExisting(true);
    repository.findById.mockResolvedValue(existing);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const command = new TogglePolicyCommand("policy-1", "org-1", false, "admin-user");

    // Act
    await handler.execute(command);

    // Assert
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    expect(saved.updatedBy).toBe("admin-user");
  });

  it("should invalidate the org-level masking policies cache after save", async () => {
    // Arrange
    const existing = makeExisting(true);
    repository.findById.mockResolvedValue(existing);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const command = new TogglePolicyCommand("policy-1", "org-1", false, "user-2");

    // Act
    await handler.execute(command);

    // Assert
    expect(cache.delete).toHaveBeenCalledWith("masking_policies:org-1");
  });

  it("should return a PolicyResponseDto from PolicyResponseDto.fromDomain", async () => {
    // Arrange
    const existing = makeExisting(true);
    repository.findById.mockResolvedValue(existing);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const fakeDto = { id: "policy-1", enabled: false } as any;
    jest.spyOn(PolicyResponseDto, "fromDomain").mockReturnValue(fakeDto);
    const command = new TogglePolicyCommand("policy-1", "org-1", false, "user-2");

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result).toBe(fakeDto);
  });

  it("should preserve existing rules when toggling enabled state", async () => {
    // Arrange
    const existingWithRules = new DataMaskingPolicy({
      id: "policy-1",
      organizationId: "org-1",
      name: "Policy with Rules",
      enabled: true,
      rules: [
        {
          id: "r1",
          name: "Email Rule",
          enabled: true,
          priority: 1,
          targetField: TargetField.BODY,
          matchType: MatchType.BUILTIN,
          builtinPattern: BuiltinPattern.EMAIL,
          maskType: MaskType.REDACT,
        },
      ],
      createdBy: "user-1",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    repository.findById.mockResolvedValue(existingWithRules);
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const command = new TogglePolicyCommand("policy-1", "org-1", false, "user-2");

    // Act
    await handler.execute(command);

    // Assert
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    expect(saved.rules).toHaveLength(1);
    expect(saved.rules[0].id).toBe("r1");
  });
});
