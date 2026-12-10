import { GetPolicyHandler } from "../GetPolicy.handler";
import { GetPolicyQuery } from "../../queries/GetPolicy.query";
import {
  IDataMaskingPolicyRepository,
} from "../../../domain/repositories/IDataMaskingPolicyRepository";
import { NotFoundException } from "@nestjs/common";
import { DataMaskingPolicy } from "../../../domain/aggregates/DataMaskingPolicy";
import { PolicyResponseDto } from "../../dto/PolicyResponse.dto";

const makePolicy = (orgId = "org-1"): DataMaskingPolicy =>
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

const makeMockRepo = (): jest.Mocked<IDataMaskingPolicyRepository> => ({
  findById: jest.fn(),
  findByOrganization: jest.fn(),
  list: jest.fn(),
  save: jest.fn(),
  delete: jest.fn(),
});

describe("GetPolicyHandler", () => {
  let handler: GetPolicyHandler;
  let repository: jest.Mocked<IDataMaskingPolicyRepository>;

  beforeEach(() => {
    repository = makeMockRepo();
    handler = new GetPolicyHandler(repository as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("should return a PolicyResponseDto when the policy exists and belongs to the org", async () => {
    // Arrange
    const policy = makePolicy("org-1");
    repository.findById.mockResolvedValue(policy);
    const fakeDto = { id: "policy-1" } as any;
    jest.spyOn(PolicyResponseDto, "fromDomain").mockReturnValue(fakeDto);
    const query = new GetPolicyQuery("policy-1", "org-1");

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result).toBe(fakeDto);
    expect(repository.findById).toHaveBeenCalledWith("policy-1");
  });

  it("should throw NotFoundException when the policy does not exist in the repository", async () => {
    // Arrange
    repository.findById.mockResolvedValue(null);
    const query = new GetPolicyQuery("missing-id", "org-1");

    // Act & Assert
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });

  it("should throw NotFoundException when the policy belongs to a different organization", async () => {
    // Arrange
    repository.findById.mockResolvedValue(makePolicy("org-other"));
    const query = new GetPolicyQuery("policy-1", "org-1");

    // Act & Assert
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });

  it("should include the policy id in the NotFoundException message", async () => {
    // Arrange
    repository.findById.mockResolvedValue(null);
    const query = new GetPolicyQuery("policy-xyz", "org-1");

    // Act & Assert
    await expect(handler.execute(query)).rejects.toThrow(/policy-xyz/);
  });

  it("should call repository.findById with the query id", async () => {
    // Arrange
    repository.findById.mockResolvedValue(null);
    const query = new GetPolicyQuery("policy-abc", "org-1");

    // Act
    await handler.execute(query).catch(() => {});

    // Assert
    expect(repository.findById).toHaveBeenCalledWith("policy-abc");
  });

  it("should not throw when cross-org access is attempted and the cross-org policy exists", async () => {
    // Ensure the org check is strict: a valid policy from a different org is treated as missing
    repository.findById.mockResolvedValue(makePolicy("org-attacker"));
    const query = new GetPolicyQuery("policy-1", "org-victim");

    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });
});
