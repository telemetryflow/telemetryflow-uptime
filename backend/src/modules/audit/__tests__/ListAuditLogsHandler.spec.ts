import { NotFoundException } from "@nestjs/common";
import { ListAuditLogsHandler } from "../application/handlers/ListAuditLogs.handler";
import { ListAuditLogsQuery } from "../application/queries/ListAuditLogs.query";
import { AuditLog } from "../domain/aggregates/AuditLog";
import { IAuditLogRepository } from "../domain/repositories/IAuditLogRepository";

function makeAuditLog(overrides: Partial<{
  id: string;
  organizationId: string;
  userId: string;
  action: string;
  resource: string;
  resourceId: string;
}> = {}): AuditLog {
  return AuditLog.reconstitute(
    overrides.id ?? "log-1",
    overrides.organizationId ?? "org-1",
    overrides.userId ?? "user-1",
    overrides.action ?? "users:read",
    overrides.resource ?? "users",
    overrides.resourceId ?? "user-1",
    { detail: "test" },
    "127.0.0.1",
    new Date("2026-01-01T10:00:00.000Z"),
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

describe("ListAuditLogsHandler", () => {
  it("returns empty result when no logs exist", async () => {
    const repo = makeRepository();
    const handler = new ListAuditLogsHandler(repo);

    const result = await handler.execute(new ListAuditLogsQuery("org-1"));

    expect(result.data).toHaveLength(0);
    expect(result.total).toBe(0);
    expect(result.page).toBe(1);
    expect(result.hasNext).toBe(false);
    expect(result.hasPrevious).toBe(false);
  });

  it("maps audit log fields to response DTO", async () => {
    const log = makeAuditLog({ id: "log-abc", action: "roles:delete" });
    const repo = makeRepository({
      findAll: jest.fn().mockResolvedValue([log]),
      count: jest.fn().mockResolvedValue(1),
    });
    const handler = new ListAuditLogsHandler(repo);

    const result = await handler.execute(new ListAuditLogsQuery("org-1"));

    expect(result.data).toHaveLength(1);
    expect(result.data[0].id).toBe("log-abc");
    expect(result.data[0].action).toBe("roles:delete");
    expect(result.data[0].timestamp).toBe("2026-01-01T10:00:00.000Z");
  });

  it("calculates pagination metadata correctly", async () => {
    const logs = Array.from({ length: 5 }, (_, i) =>
      makeAuditLog({ id: `log-${i}` }),
    );
    const repo = makeRepository({
      findAll: jest.fn().mockResolvedValue(logs),
      count: jest.fn().mockResolvedValue(25),
    });
    const handler = new ListAuditLogsHandler(repo);

    const result = await handler.execute(
      new ListAuditLogsQuery("org-1", undefined, undefined, undefined, undefined, undefined, 2, 5),
    );

    expect(result.total).toBe(25);
    expect(result.page).toBe(2);
    expect(result.limit).toBe(5);
    expect(result.totalPages).toBe(5);
    expect(result.hasNext).toBe(true);
    expect(result.hasPrevious).toBe(true);
  });

  it("passes filters to the repository", async () => {
    const repo = makeRepository();
    const handler = new ListAuditLogsHandler(repo);
    const from = new Date("2026-01-01T00:00:00.000Z");
    const to = new Date("2026-01-31T23:59:59.000Z");

    await handler.execute(
      new ListAuditLogsQuery("org-2", "user-9", "users:create", "users", from, to),
    );

    expect(repo.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org-2",
        userId: "user-9",
        action: "users:create",
        resource: "users",
        fromTime: from,
        toTime: to,
      }),
      expect.objectContaining({ limit: 20, offset: 0 }),
    );
  });

  it("calculates correct offset from page number", async () => {
    const repo = makeRepository();
    const handler = new ListAuditLogsHandler(repo);

    await handler.execute(
      new ListAuditLogsQuery("org-1", undefined, undefined, undefined, undefined, undefined, 3, 10),
    );

    expect(repo.findAll).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ offset: 20 }),
    );
  });
});
