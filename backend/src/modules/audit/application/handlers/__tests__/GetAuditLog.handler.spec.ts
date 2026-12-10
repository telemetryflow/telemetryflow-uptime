import { NotFoundException } from "@nestjs/common";
import { GetAuditLogHandler } from "../GetAuditLog.handler";
import { GetAuditLogQuery } from "../../queries/GetAuditLog.query";
import { IAuditLogRepository } from "../../../domain/repositories/IAuditLogRepository";
import { AuditLog } from "../../../domain/aggregates/AuditLog";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const FIXED_DATE = new Date("2026-06-15T08:30:00.000Z");
const FIXED_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

function makeAuditLog(overrides: Partial<{
  id: string;
  organizationId: string;
  userId: string;
  action: string;
  resource: string;
  resourceId: string;
  metadata: Record<string, unknown>;
  ipAddress: string;
  timestamp: Date;
}> = {}): AuditLog {
  return AuditLog.reconstitute(
    overrides.id ?? FIXED_ID,
    overrides.organizationId ?? "org-1",
    overrides.userId ?? "user-1",
    overrides.action ?? "users:delete",
    overrides.resource ?? "users",
    overrides.resourceId ?? "res-1",
    overrides.metadata ?? { reason: "cleanup" },
    overrides.ipAddress ?? "10.0.0.1",
    overrides.timestamp ?? FIXED_DATE,
  );
}

function makeRepo(partials: Partial<IAuditLogRepository> = {}): IAuditLogRepository {
  return {
    findById: jest.fn().mockResolvedValue(null),
    findAll: jest.fn().mockResolvedValue([]),
    save: jest.fn().mockResolvedValue(undefined),
    count: jest.fn().mockResolvedValue(0),
    ...partials,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe("GetAuditLogHandler", () => {
  let handler: GetAuditLogHandler;
  let repo: IAuditLogRepository;

  beforeEach(() => {
    repo = makeRepo();
    handler = new GetAuditLogHandler(repo);
  });

  it("should return the DTO when the log is found", async () => {
    // Arrange
    const log = makeAuditLog();
    (repo.findById as jest.Mock).mockResolvedValue(log);
    const query = new GetAuditLogQuery(FIXED_ID);

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result.id).toBe(FIXED_ID);
    expect(result.organizationId).toBe("org-1");
  });

  it("should call repository.findById with the query id", async () => {
    // Arrange
    const log = makeAuditLog();
    (repo.findById as jest.Mock).mockResolvedValue(log);
    const query = new GetAuditLogQuery(FIXED_ID);

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.findById).toHaveBeenCalledTimes(1);
    expect(repo.findById).toHaveBeenCalledWith(FIXED_ID);
  });

  it("should throw NotFoundException when the log does not exist", async () => {
    // Arrange
    (repo.findById as jest.Mock).mockResolvedValue(null);
    const query = new GetAuditLogQuery("missing-id");

    // Act & Assert
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });

  it("should throw NotFoundException with a message that includes the queried id", async () => {
    // Arrange
    (repo.findById as jest.Mock).mockResolvedValue(null);
    const query = new GetAuditLogQuery("missing-id");

    // Act & Assert
    await expect(handler.execute(query)).rejects.toThrow('missing-id');
  });

  it("should map all fields from the domain aggregate to the DTO", async () => {
    // Arrange
    const metadata = { key: "value", nested: { count: 3 } };
    const log = makeAuditLog({
      id: FIXED_ID,
      organizationId: "org-2",
      userId: "user-99",
      action: "dashboard:view",
      resource: "dashboard",
      resourceId: "dash-42",
      metadata,
      ipAddress: "172.16.0.5",
      timestamp: FIXED_DATE,
    });
    (repo.findById as jest.Mock).mockResolvedValue(log);

    // Act
    const result = await handler.execute(new GetAuditLogQuery(FIXED_ID));

    // Assert
    expect(result).toEqual({
      id: FIXED_ID,
      organizationId: "org-2",
      userId: "user-99",
      action: "dashboard:view",
      resource: "dashboard",
      resourceId: "dash-42",
      metadata,
      ipAddress: "172.16.0.5",
      timestamp: "2026-06-15T08:30:00.000Z",
    });
  });

  it("should convert the domain timestamp Date to an ISO 8601 string in the DTO", async () => {
    // Arrange
    const log = makeAuditLog({ timestamp: FIXED_DATE });
    (repo.findById as jest.Mock).mockResolvedValue(log);

    // Act
    const result = await handler.execute(new GetAuditLogQuery(FIXED_ID));

    // Assert
    expect(result.timestamp).toBe(FIXED_DATE.toISOString());
    expect(typeof result.timestamp).toBe("string");
  });

  it("should not call findAll, save, or count (single-record fetch only)", async () => {
    // Arrange
    const log = makeAuditLog();
    (repo.findById as jest.Mock).mockResolvedValue(log);

    // Act
    await handler.execute(new GetAuditLogQuery(FIXED_ID));

    // Assert
    expect(repo.findAll).not.toHaveBeenCalled();
    expect(repo.save).not.toHaveBeenCalled();
    expect(repo.count).not.toHaveBeenCalled();
  });
});
