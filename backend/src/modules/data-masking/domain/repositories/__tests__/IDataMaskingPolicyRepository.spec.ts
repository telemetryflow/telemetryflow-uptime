import {
  IDataMaskingPolicyRepository,
  DATA_MASKING_POLICY_REPOSITORY,
  ListPoliciesOptions,
  ListPoliciesResult,
} from "../IDataMaskingPolicyRepository";
import { DataMaskingPolicy } from "../../aggregates/DataMaskingPolicy";
import { MaskType, MatchType, TargetField } from "../../value-objects/MaskingRule";

const makePolicy = (id: string, orgId = "org-1"): DataMaskingPolicy =>
  new DataMaskingPolicy({
    id,
    organizationId: orgId,
    name: `Policy ${id}`,
    enabled: true,
    rules: [],
    createdBy: "user-1",
    createdAt: new Date("2024-01-01T00:00:00Z"),
    updatedAt: new Date("2024-01-01T00:00:00Z"),
  });

describe("IDataMaskingPolicyRepository", () => {
  describe("DATA_MASKING_POLICY_REPOSITORY token", () => {
    it("should be a Symbol", () => {
      expect(typeof DATA_MASKING_POLICY_REPOSITORY).toBe("symbol");
    });

    it("should include the correct description", () => {
      expect(DATA_MASKING_POLICY_REPOSITORY.toString()).toBe(
        "Symbol(DATA_MASKING_POLICY_REPOSITORY)",
      );
    });

    it("should be a unique symbol — two references are the same object", () => {
      // Symbols created with Symbol() are unique; the const export ensures
      // the same reference is reused everywhere across the DI container.
      const ref1 = DATA_MASKING_POLICY_REPOSITORY;
      const ref2 = DATA_MASKING_POLICY_REPOSITORY;
      expect(ref1).toBe(ref2);
    });
  });

  describe("interface contract via mock implementation", () => {
    let mock: jest.Mocked<IDataMaskingPolicyRepository>;

    beforeEach(() => {
      mock = {
        findById: jest.fn(),
        findByOrganization: jest.fn(),
        list: jest.fn(),
        save: jest.fn(),
        delete: jest.fn(),
      };
    });

    it("should satisfy the interface shape (TypeScript compile-time guard)", () => {
      // If this compiles, the mock satisfies IDataMaskingPolicyRepository.
      const repo: IDataMaskingPolicyRepository = mock;
      expect(repo).toBeDefined();
    });

    it("findById should resolve to null for a missing policy", async () => {
      // Arrange
      mock.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(mock.findById("non-existent")).resolves.toBeNull();
    });

    it("findById should resolve to a DataMaskingPolicy when the policy exists", async () => {
      // Arrange
      const policy = makePolicy("policy-1");
      mock.findById.mockResolvedValue(policy);

      // Act
      const result = await mock.findById("policy-1");

      // Assert
      expect(result).toBe(policy);
      expect(result?.id).toBe("policy-1");
    });

    it("findByOrganization should return an array of policies for an org", async () => {
      // Arrange
      const policies = [makePolicy("p1"), makePolicy("p2")];
      mock.findByOrganization.mockResolvedValue(policies);

      // Act
      const result = await mock.findByOrganization("org-1");

      // Assert
      expect(result).toHaveLength(2);
    });

    it("list should return a paginated result with correct shape", async () => {
      // Arrange
      const paginatedResult: ListPoliciesResult = {
        data: [makePolicy("p1")],
        total: 1,
        page: 1,
        pageSize: 20,
      };
      mock.list.mockResolvedValue(paginatedResult);
      const opts: ListPoliciesOptions = { organizationId: "org-1" };

      // Act
      const result = await mock.list(opts);

      // Assert
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.pageSize).toBe(20);
    });

    it("save should persist and return the policy", async () => {
      // Arrange
      const policy = makePolicy("policy-1");
      mock.save.mockResolvedValue(policy);

      // Act
      const result = await mock.save(policy);

      // Assert
      expect(result).toBe(policy);
      expect(mock.save).toHaveBeenCalledWith(policy);
    });

    it("delete should resolve without a return value", async () => {
      // Arrange
      mock.delete.mockResolvedValue(undefined);

      // Act & Assert
      await expect(mock.delete("policy-1")).resolves.toBeUndefined();
      expect(mock.delete).toHaveBeenCalledWith("policy-1");
    });
  });
});
