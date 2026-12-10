import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetSqliteLocksQuery } from "../queries/GetSqliteLocks.query";
import { TypeormSqlite3DatabaseRepository } from "../../infrastructure/persistence/repositories/typeorm-sqlite3-database.repository";
import { Sqlite3ClickHouseService } from "../../infrastructure/services/Sqlite3ClickHouse.service";

@QueryHandler(GetSqliteLocksQuery)
export class GetSqliteLocksHandler implements IQueryHandler<GetSqliteLocksQuery> {
  constructor(
    private readonly dbRepo: TypeormSqlite3DatabaseRepository,
    private readonly chService: Sqlite3ClickHouseService,
  ) {}

  async execute(query: GetSqliteLocksQuery) {
    const db = await this.dbRepo.findById(query.databaseId);
    if (!db || db.organizationId !== query.organizationId) {
      return { locks: [] };
    }

    // Query lock contention metrics from ClickHouse
    const from = new Date(Date.now() - 3600_000);
    const to = new Date();

    try {
      const metrics = await this.chService.queryMetrics({
        instanceId: query.databaseId,
        organizationId: query.organizationId,
        metricNames: ["sqlite.lock.wait_count", "sqlite.lock.wait_time_ms", "sqlite.lock.contention_count"],
        from,
        to,
        table: "db_sqlite3_metrics_1m",
      });

      // Transform metrics into lock info
      const locks = [];
      const lockMap = new Map<string, any>();
      for (const m of metrics) {
        lockMap.set(m.metricName, m);
      }

      locks.push({
        lockType: "database",
        waitCount: lockMap.get("sqlite.lock.wait_count")?.avgValue ?? 0,
        waitTimeMs: lockMap.get("sqlite.lock.wait_time_ms")?.avgValue ?? 0,
        contentionCount: lockMap.get("sqlite.lock.contention_count")?.avgValue ?? 0,
      });

      return { locks };
    } catch {
      return { locks: [] };
    }
  }
}
