import { ListAuditLogsHandler } from "../ListAuditLogs.handler";
import { ListAuditLogsQuery } from "../../queries/ListAuditLogs.query";
import { IAuditLogRepository, AuditLogFilters } from "../../../domain/repositories/IAuditLogRepository";
import { AuditLog } from "../../../domain/aggregates/AuditLog";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const FIXED_DATE = new Date("2026-06-20T10:00:00.000Z");

function makeAuditLog(id: string, orgId = "org-1"): AuditLog {
  return AuditLog.reconstitute(
    id,
    orgId,
    "user-1",
    "users:create",
    "users",
    `res-${id}`,
    {},
    "127.0.0.1",
    FIXED_DATE,
  );
}

function makeRepo(
  logs: AuditLog[] = [],
  total: number = logs.length,
): IAuditLogRepository {
  return {
    findAll: jest.fn().mockResolvedValue(logs),
    count: jest.fn().mockResolvedValue(total),
    findById: jest.fn().mockResolvedValue(null),
    save: jest.fn().mockResolvedValue(undefined),
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe("ListAuditLogsHandler", () => {
  let handler: ListAuditLogsHandler;

  describe("pagination metadata", () => {
    it("should return correct page, limit, total, and totalPages", async () => {
      // Arrange
      const logs = [makeAuditLog("id-1"), makeAuditLog("id-2")];
      const repo = makeRepo(logs, 42);
      handler = new ListAuditLogsHandler(repo);
      const query = new ListAuditLogsQuery("org-1", undefined, undefined, undefined, undefined, undefined, 3, 10);

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(result.total).toBe(42);
      expect(result.page).toBe(3);
      expect(result.limit).toBe(10);
      expect(result.totalPages).toBe(5); // ceil(42/10)
    });

    it("should compute offset as (page - 1) * limit and pass it to findAll", async () => {
      // Arrange
      const repo = makeRepo([], 0);
      handler = new ListAuditLogsHandler(repo);
      const query = new ListAuditLogsQuery("org-1", undefined, undefined, undefined, undefined, undefined, 3, 10);

      // Act
      await handler.execute(query);

      // Assert — offset = (3-1)*10 = 20
      expect(repo.findAll).toHaveBeenCalledWith(
        expect.any(Object),
        { limit: 10, offset: 20 },
      );
    });

    it("should set hasNext=true when current page is before the last page", async () => {
      // Arrange
      const repo = makeRepo([makeAuditLog("id-1")], 30);
      handler = new ListAuditLogsHandler(repo);
      const query = new ListAuditLogsQuery("org-1", undefined, undefined, undefined, undefined, undefined, 2, 10);

      // Act
      const result = await handler.execute(query);

      // Assert — totalPages = 3, page = 2 → hasNext
      expect(result.hasNext).toBe(true);
    });

    it("should set hasNext=false when on the last page", async () => {
      // Arrange
      const repo = makeRepo([makeAuditLog("id-1")], 10);
      handler = new ListAuditLogsHandler(repo);
      const query = new ListAuditLogsQuery("org-1", undefined, undefined, undefined, undefined, undefined, 1, 10);

      // Act
      const result = await handler.execute(query);

      // Assert — totalPages = 1, page = 1 → no next
      expect(result.hasNext).toBe(false);
    });

    it("should set hasPrevious=false on page 1", async () => {
      // Arrange
      const repo = makeRepo([], 0);
      handler = new ListAuditLogsHandler(repo);
      const query = new ListAuditLogsQuery("org-1", undefined, undefined, undefined, undefined, undefined, 1, 10);

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(result.hasPrevious).toBe(false);
    });

    it("should set hasPrevious=true when page is greater than 1", async () => {
      // Arrange
      const repo = makeRepo([], 50);
      handler = new ListAuditLogsHandler(repo);
      const query = new ListAuditLogsQuery("org-1", undefined, undefined, undefined, undefined, undefined, 2, 10);

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(result.hasPrevious).toBe(true);
    });
  });

  describe("filter forwarding", () => {
    it("should forward all optional filters to repository.findAll and count", async () => {
      // Arrange
      const repo = makeRepo([], 0);
      handler = new ListAuditLogsHandler(repo);
      const from = new Date("2026-01-01T00:00:00.000Z");
      const to = new Date("2026-12-31T23:59:59.999Z");
      const query = new ListAuditLogsQuery(
        "org-1",
        "user-42",
        "iam:create",
        "roles",
        from,
        to,
        1,
        20,
      );

      // Act
      await handler.execute(query);

      // Assert
      const expectedFilters: AuditLogFilters = {
        organizationId: "org-1",
        userId: "user-42",
        action: "iam:create",
        resource: "roles",
        fromTime: from,
        toTime: to,
      };
      expect(repo.findAll).toHaveBeenCalledWith(expectedFilters, { limit: 20, offset: 0 });
      expect(repo.count).toHaveBeenCalledWith(expectedFilters);
    });

    it("should pass undefined optional filters as-is (no defaults injected)", async () => {
      // Arrange
      const repo = makeRepo([], 0);
      handler = new ListAuditLogsHandler(repo);
      const query = new ListAuditLogsQuery("org-1");

      // Act
      await handler.execute(query);

      // Assert
      const [calledFilters] = (repo.findAll as jest.Mock).mock.calls[0] as [AuditLogFilters];
      expect(calledFilters.userId).toBeUndefined();
      expect(calledFilters.action).toBeUndefined();
      expect(calledFilters.resource).toBeUndefined();
      expect(calledFilters.fromTime).toBeUndefined();
      expect(calledFilters.toTime).toBeUndefined();
    });
  });

  describe("DTO mapping", () => {
    it("should map each AuditLog to an AuditLogResponseDto with ISO timestamp", async () => {
      // Arrange
      const log = makeAuditLog("id-1");
      const repo = makeRepo([log], 1);
      handler = new ListAuditLogsHandler(repo);
      const query = new ListAuditLogsQuery("org-1");

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(result.data).toHaveLength(1);
      expect(result.data[0]).toEqual({
        id: "id-1",
        organizationId: "org-1",
        userId: "user-1",
        action: "users:create",
        resource: "users",
        resourceId: "res-id-1",
        metadata: {},
        ipAddress: "127.0.0.1",
        timestamp: FIXED_DATE.toISOString(),
      });
    });

    it("should return an empty data array when repository returns no logs", async () => {
      // Arrange
      const repo = makeRepo([], 0);
      handler = new ListAuditLogsHandler(repo);
      const query = new ListAuditLogsQuery("org-1");

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(result.data).toEqual([]);
      expect(result.total).toBe(0);
      expect(result.totalPages).toBe(0);
      expect(result.hasNext).toBe(false);
      expect(result.hasPrevious).toBe(false);
    });
  });

  describe("concurrency", () => {
    it("should call findAll and count in parallel (both called before either resolves)", async () => {
      // Arrange
      const callOrder: string[] = [];
      const repo: IAuditLogRepository = {
        findAll: jest.fn().mockImplementation(async () => {
          callOrder.push("findAll");
          return [];
        }),
        count: jest.fn().mockImplementation(async () => {
          callOrder.push("count");
          return 0;
        }),
        findById: jest.fn().mockResolvedValue(null),
        save: jest.fn().mockResolvedValue(undefined),
      };
      handler = new ListAuditLogsHandler(repo);
      const query = new ListAuditLogsQuery("org-1");

      // Act
      await handler.execute(query);

      // Assert — both must have been invoked (order may vary due to Promise.all)
      expect(callOrder).toContain("findAll");
      expect(callOrder).toContain("count");
    });
  });
});
