import { ListPoliciesHandler } from "../ListPolicies.handler";
import { ListPoliciesQuery } from "../../queries/ListPolicies.query";
import {
  IDataMaskingPolicyRepository,
  ListPoliciesResult,
} from "../../../domain/repositories/IDataMaskingPolicyRepository";
import { PolicyResponseDto } from "../../dto/PolicyResponse.dto";
import { DataMaskingPolicy } from "../../../domain/aggregates/DataMaskingPolicy";

const makePolicy = (id: string): DataMaskingPolicy =>
  new DataMaskingPolicy({
    id,
    organizationId: "org-1",
    name: `Policy ${id}`,
    enabled: true,
    rules: [],
    createdBy: "user-1",
    createdAt: new Date("2024-01-01T00:00:00Z"),
    updatedAt: new Date("2024-01-01T00:00:00Z"),
  });

const makeListResult = (
  overrides: Partial<ListPoliciesResult> = {},
): ListPoliciesResult => ({
  data: [],
  total: 0,
  page: 1,
  pageSize: 20,
  ...overrides,
});

const makeMockRepo = (): jest.Mocked<IDataMaskingPolicyRepository> => ({
  findById: jest.fn(),
  findByOrganization: jest.fn(),
  list: jest.fn(),
  save: jest.fn(),
  delete: jest.fn(),
});

describe("ListPoliciesHandler", () => {
  let handler: ListPoliciesHandler;
  let repository: jest.Mocked<IDataMaskingPolicyRepository>;

  beforeEach(() => {
    repository = makeMockRepo();
    handler = new ListPoliciesHandler(repository as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("should call repository.list with all options from the query", async () => {
    // Arrange
    repository.list.mockResolvedValue(makeListResult());
    const query = new ListPoliciesQuery("org-1", 2, 10, "ws-1", true, "PII");

    // Act
    await handler.execute(query);

    // Assert
    expect(repository.list).toHaveBeenCalledWith({
      organizationId: "org-1",
      workspaceId: "ws-1",
      enabled: true,
      page: 2,
      pageSize: 10,
      search: "PII",
    });
  });

  it("should map each domain policy to a PolicyResponseDto", async () => {
    // Arrange
    const policies = [makePolicy("p1"), makePolicy("p2")];
    repository.list.mockResolvedValue(makeListResult({ data: policies, total: 2 }));
    jest
      .spyOn(PolicyResponseDto, "fromDomain")
      .mockImplementation((p) => ({ id: p.id }) as any);

    // Act
    const result = await handler.execute(new ListPoliciesQuery("org-1"));

    // Assert
    expect(result.data).toHaveLength(2);
    expect(result.data[0]).toEqual({ id: "p1" });
    expect(result.data[1]).toEqual({ id: "p2" });
  });

  it("should populate pagination metadata from the repository result", async () => {
    // Arrange
    repository.list.mockResolvedValue(
      makeListResult({ total: 42, page: 3, pageSize: 10 }),
    );
    jest.spyOn(PolicyResponseDto, "fromDomain").mockReturnValue({} as any);

    // Act
    const result = await handler.execute(new ListPoliciesQuery("org-1", 3, 10));

    // Assert
    expect(result.total).toBe(42);
    expect(result.page).toBe(3);
    expect(result.pageSize).toBe(10);
  });

  it("should compute totalPages correctly using Math.ceil(total / pageSize)", async () => {
    // Arrange — 21 items in pages of 20 → 2 pages
    repository.list.mockResolvedValue(
      makeListResult({ total: 21, page: 1, pageSize: 20 }),
    );
    jest.spyOn(PolicyResponseDto, "fromDomain").mockReturnValue({} as any);

    // Act
    const result = await handler.execute(new ListPoliciesQuery("org-1"));

    // Assert
    expect(result.totalPages).toBe(2);
  });

  it("should return totalPages=0 when total is 0", async () => {
    // Arrange
    repository.list.mockResolvedValue(makeListResult({ total: 0, pageSize: 20 }));

    // Act
    const result = await handler.execute(new ListPoliciesQuery("org-1"));

    // Assert
    expect(result.totalPages).toBe(0);
    expect(result.data).toEqual([]);
  });

  it("should return totalPages=1 when total equals pageSize exactly", async () => {
    // Arrange — exactly 20 items, 20 per page → 1 page
    repository.list.mockResolvedValue(
      makeListResult({ total: 20, page: 1, pageSize: 20 }),
    );
    jest.spyOn(PolicyResponseDto, "fromDomain").mockReturnValue({} as any);

    // Act
    const result = await handler.execute(new ListPoliciesQuery("org-1"));

    // Assert
    expect(result.totalPages).toBe(1);
  });

  it("should propagate repository errors to the caller", async () => {
    // Arrange
    repository.list.mockRejectedValue(new Error("DB timeout"));

    // Act & Assert
    await expect(
      handler.execute(new ListPoliciesQuery("org-1")),
    ).rejects.toThrow("DB timeout");
  });
});
