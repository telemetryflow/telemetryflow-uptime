import { NotFoundException } from "@nestjs/common";
import { GetCloudAccountHandler } from "../GetCloudAccount.handler";
import { GetCloudAccountQuery } from "../GetCloudAccount.query";
import { CloudAccount } from "../../../domain/aggregates/CloudAccount";

function makeAccount(): CloudAccount {
  return new CloudAccount({
    id: "account-001",
    organizationId: "org-001",
    name: "AWS Production",
    provider: "aws",
    accountIdentifier: "123456789012",
    credentials: { roleArn: "arn:aws:iam::123456789012:role/TFOCostReader" },
    syncConfig: { regions: ["us-east-1"] },
    status: "synced",
    consecutiveSyncFailures: 0,
    isEnabled: true,
  });
}

function makeMockRepo(account: CloudAccount | null = makeAccount()) {
  return {
    findById: jest.fn().mockResolvedValue(account),
    findAll: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
}

describe("GetCloudAccountHandler", () => {
  it("should throw NotFoundException when account is not found", async () => {
    // Arrange
    const repo = makeMockRepo(null);
    const handler = new GetCloudAccountHandler(repo as any);
    const query = new GetCloudAccountQuery("missing-id", "org-001");

    // Act & Assert
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });

  it("should call repo.findById with id and organizationId", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new GetCloudAccountHandler(repo as any);
    const query = new GetCloudAccountQuery("account-001", "org-001");

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.findById).toHaveBeenCalledWith("account-001", "org-001");
  });

  it("should return a safe DTO (never the raw credentials) when found", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new GetCloudAccountHandler(repo as any);
    const query = new GetCloudAccountQuery("account-001", "org-001");

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result.id).toBe("account-001");
    // Credentials must NEVER be exposed in responses — only a boolean flag.
    expect((result as any).credentials).toBeUndefined();
    expect(result.credentialsConfigured).toBe(false);
  });

  it("should return account with correct provider", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new GetCloudAccountHandler(repo as any);
    const query = new GetCloudAccountQuery("account-001", "org-001");

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result.provider).toBe("aws");
  });

  it("should call findById exactly once", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new GetCloudAccountHandler(repo as any);
    const query = new GetCloudAccountQuery("account-001", "org-001");

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.findById).toHaveBeenCalledTimes(1);
  });

  it("should propagate repository errors", async () => {
    // Arrange
    const repo = makeMockRepo();
    repo.findById.mockRejectedValue(new Error("ClickHouse timeout"));
    const handler = new GetCloudAccountHandler(repo as any);
    const query = new GetCloudAccountQuery("account-001", "org-001");

    // Act & Assert
    await expect(handler.execute(query)).rejects.toThrow("ClickHouse timeout");
  });

  it("should not call any other repo method besides findById", async () => {
    // Arrange
    const repo = makeMockRepo();
    const handler = new GetCloudAccountHandler(repo as any);
    const query = new GetCloudAccountQuery("account-001", "org-001");

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.save).not.toHaveBeenCalled();
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.delete).not.toHaveBeenCalled();
  });
});
