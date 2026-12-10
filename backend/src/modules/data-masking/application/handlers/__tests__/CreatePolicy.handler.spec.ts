import { CreatePolicyHandler } from "../CreatePolicy.handler";
import { CreatePolicyCommand } from "../../commands/CreatePolicy.command";
import {
  IDataMaskingPolicyRepository,
  DATA_MASKING_POLICY_REPOSITORY,
} from "../../../domain/repositories/IDataMaskingPolicyRepository";
import { ICacheService } from "@/shared/cache/interfaces/cache.interface";
import { PolicyResponseDto } from "../../dto/PolicyResponse.dto";
import { DataMaskingPolicy } from "../../../domain/aggregates/DataMaskingPolicy";
import { MatchType, MaskType, TargetField, BuiltinPattern } from "../../../domain/value-objects/MaskingRule";

// uuid is globally mocked by jest config: test/__mocks__/uuid.js
// We spy on the actual call to verify a uuid string is assigned.

const makeSavedPolicy = (id = "generated-uuid"): DataMaskingPolicy =>
  new DataMaskingPolicy({
    id,
    organizationId: "org-1",
    name: "PII Policy",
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

const makeMockRepo = (
  savedPolicy?: DataMaskingPolicy,
): jest.Mocked<IDataMaskingPolicyRepository> => ({
  findById: jest.fn(),
  findByOrganization: jest.fn(),
  list: jest.fn(),
  save: jest.fn().mockResolvedValue(savedPolicy ?? makeSavedPolicy()),
  delete: jest.fn(),
});

describe("CreatePolicyHandler", () => {
  let handler: CreatePolicyHandler;
  let repository: jest.Mocked<IDataMaskingPolicyRepository>;
  let cache: jest.Mocked<ICacheService>;

  beforeEach(() => {
    repository = makeMockRepo();
    cache = makeMockCache();
    handler = new CreatePolicyHandler(repository as any, cache as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("should call repository.save with a correctly constructed DataMaskingPolicy", async () => {
    // Arrange
    const command = new CreatePolicyCommand(
      "org-1",
      "PII Policy",
      [],
      "user-1",
      "Masks PII fields",
      "ws-99",
      true,
    );

    // Act
    await handler.execute(command);

    // Assert
    expect(repository.save).toHaveBeenCalledTimes(1);
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    expect(saved).toBeInstanceOf(DataMaskingPolicy);
    expect(saved.organizationId).toBe("org-1");
    expect(saved.name).toBe("PII Policy");
    expect(saved.description).toBe("Masks PII fields");
    expect(saved.workspaceId).toBe("ws-99");
    expect(saved.enabled).toBe(true);
    expect(saved.createdBy).toBe("user-1");
    expect(saved.id).toBeTruthy(); // uuid assigned
  });

  it("should use enabled=true by default when not explicitly provided", async () => {
    // Arrange
    const command = new CreatePolicyCommand("org-1", "PII Policy", [], "user-1");

    // Act
    await handler.execute(command);

    // Assert
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    expect(saved.enabled).toBe(true);
  });

  it("should set both createdAt and updatedAt to the same timestamp on creation", async () => {
    // Arrange
    const before = new Date();
    const command = new CreatePolicyCommand("org-1", "PII Policy", [], "user-1");

    // Act
    await handler.execute(command);

    // Assert
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    const after = new Date();
    expect(saved.createdAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect(saved.createdAt.getTime()).toBeLessThanOrEqual(after.getTime());
    expect(saved.createdAt.toISOString()).toBe(saved.updatedAt.toISOString());
  });

  it("should invalidate the org-level masking policies cache after save", async () => {
    // Arrange
    const command = new CreatePolicyCommand("org-1", "PII Policy", [], "user-1");

    // Act
    await handler.execute(command);

    // Assert
    expect(cache.delete).toHaveBeenCalledWith("masking_policies:org-1");
  });

  it("should return a PolicyResponseDto produced by PolicyResponseDto.fromDomain", async () => {
    // Arrange
    const fakeDto = { id: "generated-uuid", name: "PII Policy" } as any;
    const spy = jest.spyOn(PolicyResponseDto, "fromDomain").mockReturnValue(fakeDto);
    const command = new CreatePolicyCommand("org-1", "PII Policy", [], "user-1");

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(spy).toHaveBeenCalledTimes(1);
    expect(result).toBe(fakeDto);
  });

  it("should propagate repository.save errors to the caller", async () => {
    // Arrange
    repository.save.mockRejectedValue(new Error("DB unavailable"));
    const command = new CreatePolicyCommand("org-1", "PII Policy", [], "user-1");

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow("DB unavailable");
  });

  it("should convert MaskingRuleProps passed in command into sorted MaskingRule instances", async () => {
    // Arrange
    const rules = [
      {
        id: "r2",
        name: "Rule B",
        enabled: true,
        priority: 20,
        targetField: TargetField.BODY,
        matchType: MatchType.BUILTIN,
        builtinPattern: BuiltinPattern.SSN,
        maskType: MaskType.REDACT,
      },
      {
        id: "r1",
        name: "Rule A",
        enabled: true,
        priority: 5,
        targetField: TargetField.BODY,
        matchType: MatchType.BUILTIN,
        builtinPattern: BuiltinPattern.EMAIL,
        maskType: MaskType.REDACT,
      },
    ];
    repository.save.mockImplementation((p) => Promise.resolve(p));
    const command = new CreatePolicyCommand("org-1", "PII Policy", rules, "user-1");

    // Act
    await handler.execute(command);

    // Assert — rules sorted by priority on the constructed aggregate
    const saved: DataMaskingPolicy = repository.save.mock.calls[0][0];
    expect(saved.rules[0].id).toBe("r1");
    expect(saved.rules[1].id).toBe("r2");
  });
});
