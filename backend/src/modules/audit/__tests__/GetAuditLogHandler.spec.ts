import { NotFoundException } from "@nestjs/common";
import { GetAuditLogHandler } from "../application/handlers/GetAuditLog.handler";
import { GetAuditLogQuery } from "../application/queries/GetAuditLog.query";
import { AuditLog } from "../domain/aggregates/AuditLog";
import { IAuditLogRepository } from "../domain/repositories/IAuditLogRepository";

function makeAuditLog(id: string = "log-1"): AuditLog {
  return AuditLog.reconstitute(
    id,
    "org-1",
    "user-1",
    "users:update",
    "users",
    "user-42",
    { reason: "profile update" },
    "10.0.0.1",
    new Date("2026-06-15T08:30:00.000Z"),
  );
}

function makeRepository(overrides: Partial<IAuditLogRepository> = {}): IAuditLogRepository {
  return {
    findAll: jest.fn().mockResolvedValue([]),
    findById: jest.fn().mockResolvedValue(null),
    save: jest.fn().mockResolvedValue(undefined),
    count: jest.fn().mockResolvedValue(0),
    ...overrides,
  };
}

describe("GetAuditLogHandler", () => {
  it("throws NotFoundException when log does not exist", async () => {
    const repo = makeRepository({ findById: jest.fn().mockResolvedValue(null) });
    const handler = new GetAuditLogHandler(repo);

    await expect(handler.execute(new GetAuditLogQuery("missing-id"))).rejects.toThrow(
      NotFoundException,
    );
  });

  it("throws NotFoundException with the log id in the message", async () => {
    const repo = makeRepository({ findById: jest.fn().mockResolvedValue(null) });
    const handler = new GetAuditLogHandler(repo);

    await expect(handler.execute(new GetAuditLogQuery("ghost-123"))).rejects.toThrow(
      /ghost-123/,
    );
  });

  it("returns the mapped DTO when log is found", async () => {
    const log = makeAuditLog("found-log");
    const repo = makeRepository({ findById: jest.fn().mockResolvedValue(log) });
    const handler = new GetAuditLogHandler(repo);

    const result = await handler.execute(new GetAuditLogQuery("found-log"));

    expect(result.id).toBe("found-log");
    expect(result.organizationId).toBe("org-1");
    expect(result.userId).toBe("user-1");
    expect(result.action).toBe("users:update");
    expect(result.resource).toBe("users");
    expect(result.resourceId).toBe("user-42");
    expect(result.metadata).toEqual({ reason: "profile update" });
    expect(result.ipAddress).toBe("10.0.0.1");
    expect(result.timestamp).toBe("2026-06-15T08:30:00.000Z");
  });

  it("queries the repository with the correct id", async () => {
    const log = makeAuditLog("specific-id");
    const findById = jest.fn().mockResolvedValue(log);
    const repo = makeRepository({ findById });
    const handler = new GetAuditLogHandler(repo);

    await handler.execute(new GetAuditLogQuery("specific-id"));

    expect(findById).toHaveBeenCalledWith("specific-id");
    expect(findById).toHaveBeenCalledTimes(1);
  });
});
