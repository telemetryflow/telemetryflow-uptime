import { IWorkspaceRepository } from "../IWorkspaceRepository";
import { Workspace } from "../../aggregates/Workspace";
import { WorkspaceId } from "../../value-objects/WorkspaceId";
import { OrganizationId } from "../../value-objects/OrganizationId";

/**
 * These tests verify the IWorkspaceRepository interface contract by exercising
 * a jest mock implementation. They confirm method signatures and expected
 * async return shapes — no database or HTTP involved.
 */

const ORG_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const WS_ID = "11111111-2222-4333-8444-555555555555";

function makeRepo(): jest.Mocked<IWorkspaceRepository> {
  return {
    findAll: jest.fn(),
    findById: jest.fn(),
    findByCode: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };
}

describe("IWorkspaceRepository contract", () => {
  let repo: jest.Mocked<IWorkspaceRepository>;

  beforeEach(() => {
    repo = makeRepo();
  });

  it("findAll() should resolve with an empty array when no workspaces exist", async () => {
    // Arrange
    repo.findAll.mockResolvedValue([]);

    // Act
    const result = await repo.findAll();

    // Assert
    expect(result).toEqual([]);
    expect(repo.findAll).toHaveBeenCalledTimes(1);
  });

  it("findAll() should accept an optional OrganizationId filter", async () => {
    // Arrange
    const orgId = OrganizationId.create(ORG_ID);
    const ws = Workspace.create("Prod", "prod", orgId);
    repo.findAll.mockResolvedValue([ws]);

    // Act
    const result = await repo.findAll(orgId);

    // Assert
    expect(result).toHaveLength(1);
    expect(repo.findAll).toHaveBeenCalledWith(orgId);
  });

  it("findById() should resolve with a Workspace when found", async () => {
    // Arrange
    const orgId = OrganizationId.create(ORG_ID);
    const ws = Workspace.create("Dev", "dev", orgId);
    const wsId = WorkspaceId.create(WS_ID);
    repo.findById.mockResolvedValue(ws);

    // Act
    const result = await repo.findById(wsId);

    // Assert
    expect(result).toBe(ws);
    expect(repo.findById).toHaveBeenCalledWith(wsId);
  });

  it("findById() should resolve with null when not found", async () => {
    // Arrange
    repo.findById.mockResolvedValue(null);
    const wsId = WorkspaceId.create(WS_ID);

    // Act
    const result = await repo.findById(wsId);

    // Assert
    expect(result).toBeNull();
  });

  it("findByCode() should resolve with null when code does not match", async () => {
    // Arrange
    repo.findByCode.mockResolvedValue(null);

    // Act
    const result = await repo.findByCode("nonexistent");

    // Assert
    expect(result).toBeNull();
    expect(repo.findByCode).toHaveBeenCalledWith("nonexistent");
  });

  it("save() should be called with the workspace aggregate", async () => {
    // Arrange
    const ws = Workspace.create("New WS", "new", OrganizationId.create(ORG_ID));
    repo.save.mockResolvedValue(undefined);

    // Act
    await repo.save(ws);

    // Assert
    expect(repo.save).toHaveBeenCalledWith(ws);
  });

  it("delete() should be called with the WorkspaceId", async () => {
    // Arrange
    const wsId = WorkspaceId.create(WS_ID);
    repo.delete.mockResolvedValue(undefined);

    // Act
    await repo.delete(wsId);

    // Assert
    expect(repo.delete).toHaveBeenCalledWith(wsId);
  });
});
