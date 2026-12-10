import { AuditLog } from "../../aggregates/AuditLog";
import {
  IAuditLogRepository,
  AuditLogFilters,
  AuditLogPagination,
} from "../IAuditLogRepository";

// ---------------------------------------------------------------------------
// In-memory implementation used to verify the interface contract
// ---------------------------------------------------------------------------
class InMemoryAuditLogRepository implements IAuditLogRepository {
  private readonly store: AuditLog[] = [];

  async findAll(filters: AuditLogFilters, pagination: AuditLogPagination): Promise<AuditLog[]> {
    let results = this.store.filter((log) => {
      if (filters.organizationId && log.organizationId !== filters.organizationId) return false;
      if (filters.userId && log.userId !== filters.userId) return false;
      if (filters.action && log.action !== filters.action) return false;
      if (filters.resource && log.resource !== filters.resource) return false;
      if (filters.fromTime && log.timestamp < filters.fromTime) return false;
      if (filters.toTime && log.timestamp > filters.toTime) return false;
      return true;
    });
    return results.slice(pagination.offset, pagination.offset + pagination.limit);
  }

  async findById(id: string): Promise<AuditLog | null> {
    return this.store.find((log) => log.id === id) ?? null;
  }

  async save(log: AuditLog): Promise<void> {
    this.store.push(log);
  }

  async count(filters: AuditLogFilters): Promise<number> {
    return (await this.findAll(filters, { limit: Number.MAX_SAFE_INTEGER, offset: 0 })).length;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function makeLog(overrides: Partial<{
  organizationId: string;
  userId: string;
  action: string;
  resource: string;
  resourceId: string;
}> = {}): AuditLog {
  return AuditLog.create(
    overrides.organizationId ?? "org-1",
    overrides.userId ?? "user-1",
    overrides.action ?? "users:read",
    overrides.resource ?? "users",
    overrides.resourceId ?? "res-1",
  );
}

describe("IAuditLogRepository — in-memory contract", () => {
  let repo: IAuditLogRepository;

  beforeEach(() => {
    repo = new InMemoryAuditLogRepository();
  });

  describe("save() + findById()", () => {
    it("should retrieve a saved log by its id", async () => {
      // Arrange
      const log = makeLog();
      await repo.save(log);

      // Act
      const found = await repo.findById(log.id);

      // Assert
      expect(found).not.toBeNull();
      expect(found!.id).toBe(log.id);
    });

    it("should return null when no log exists for the given id", async () => {
      // Act
      const found = await repo.findById("non-existent-id");

      // Assert
      expect(found).toBeNull();
    });
  });

  describe("findAll()", () => {
    it("should return all logs when filters are empty", async () => {
      // Arrange
      await repo.save(makeLog({ organizationId: "org-1" }));
      await repo.save(makeLog({ organizationId: "org-2" }));

      // Act
      const results = await repo.findAll({}, { limit: 10, offset: 0 });

      // Assert
      expect(results).toHaveLength(2);
    });

    it("should filter by organizationId", async () => {
      // Arrange
      await repo.save(makeLog({ organizationId: "org-1" }));
      await repo.save(makeLog({ organizationId: "org-2" }));

      // Act
      const results = await repo.findAll({ organizationId: "org-1" }, { limit: 10, offset: 0 });

      // Assert
      expect(results).toHaveLength(1);
      expect(results[0].organizationId).toBe("org-1");
    });

    it("should apply pagination (limit + offset)", async () => {
      // Arrange
      for (let i = 0; i < 5; i++) {
        await repo.save(makeLog({ resourceId: `res-${i}` }));
      }

      // Act
      const page2 = await repo.findAll({}, { limit: 2, offset: 2 });

      // Assert
      expect(page2).toHaveLength(2);
    });

    it("should return empty array when no logs match the filter", async () => {
      // Arrange
      await repo.save(makeLog({ userId: "user-A" }));

      // Act
      const results = await repo.findAll({ userId: "user-Z" }, { limit: 10, offset: 0 });

      // Assert
      expect(results).toEqual([]);
    });
  });

  describe("count()", () => {
    it("should return the total count matching the filters", async () => {
      // Arrange
      await repo.save(makeLog({ organizationId: "org-1" }));
      await repo.save(makeLog({ organizationId: "org-1" }));
      await repo.save(makeLog({ organizationId: "org-2" }));

      // Act
      const total = await repo.count({ organizationId: "org-1" });

      // Assert
      expect(total).toBe(2);
    });

    it("should return 0 when the store is empty", async () => {
      // Act
      const total = await repo.count({});

      // Assert
      expect(total).toBe(0);
    });
  });
});
