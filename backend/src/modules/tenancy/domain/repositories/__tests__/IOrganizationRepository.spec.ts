import { IOrganizationRepository } from "../IOrganizationRepository";
import { Organization } from "../../aggregates/Organization";
import { OrganizationId } from "../../value-objects/OrganizationId";
import { RegionId } from "../../value-objects/RegionId";

/**
 * These tests verify the IOrganizationRepository interface contract by
 * exercising a jest mock implementation. No database or HTTP involved.
 */

const ORG_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const REGION_ID = "22222222-3333-4444-8555-666666666666";

function makeRepo(): jest.Mocked<IOrganizationRepository> {
  return {
    findAll: jest.fn(),
    findById: jest.fn(),
    findByCode: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };
}

describe("IOrganizationRepository contract", () => {
  let repo: jest.Mocked<IOrganizationRepository>;

  beforeEach(() => {
    repo = makeRepo();
  });

  it("findAll() should resolve with an empty array when no organizations exist", async () => {
    // Arrange
    repo.findAll.mockResolvedValue([]);

    // Act
    const result = await repo.findAll();

    // Assert
    expect(result).toEqual([]);
    expect(repo.findAll).toHaveBeenCalledTimes(1);
  });

  it("findAll() should accept an optional RegionId filter", async () => {
    // Arrange
    const regionId = RegionId.create(REGION_ID);
    const org = Organization.create("Acme", "acme", regionId);
    repo.findAll.mockResolvedValue([org]);

    // Act
    const result = await repo.findAll(regionId);

    // Assert
    expect(result).toHaveLength(1);
    expect(repo.findAll).toHaveBeenCalledWith(regionId);
  });

  it("findById() should resolve with an Organization when found", async () => {
    // Arrange
    const orgId = OrganizationId.create(ORG_ID);
    const org = Organization.create("TelemetryFlow", "tf", RegionId.create(REGION_ID));
    repo.findById.mockResolvedValue(org);

    // Act
    const result = await repo.findById(orgId);

    // Assert
    expect(result).toBe(org);
    expect(repo.findById).toHaveBeenCalledWith(orgId);
  });

  it("findById() should resolve with null when not found", async () => {
    // Arrange
    const orgId = OrganizationId.create(ORG_ID);
    repo.findById.mockResolvedValue(null);

    // Act
    const result = await repo.findById(orgId);

    // Assert
    expect(result).toBeNull();
  });

  it("findByCode() should resolve with null when code does not match", async () => {
    // Arrange
    repo.findByCode.mockResolvedValue(null);

    // Act
    const result = await repo.findByCode("unknown-code");

    // Assert
    expect(result).toBeNull();
    expect(repo.findByCode).toHaveBeenCalledWith("unknown-code");
  });

  it("save() should be called with the organization aggregate", async () => {
    // Arrange
    const org = Organization.create("New Org", "new", RegionId.create(REGION_ID));
    repo.save.mockResolvedValue(undefined);

    // Act
    await repo.save(org);

    // Assert
    expect(repo.save).toHaveBeenCalledWith(org);
  });

  it("delete() should be called with the OrganizationId", async () => {
    // Arrange
    const orgId = OrganizationId.create(ORG_ID);
    repo.delete.mockResolvedValue(undefined);

    // Act
    await repo.delete(orgId);

    // Assert
    expect(repo.delete).toHaveBeenCalledWith(orgId);
  });
});
