import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetSqliteIntegrityQuery } from "../queries/GetSqliteIntegrity.query";
import { Sqlite3ClickHouseService } from "../../infrastructure/services/Sqlite3ClickHouse.service";
import { TypeormSqlite3DatabaseRepository } from "../../infrastructure/persistence/repositories/typeorm-sqlite3-database.repository";

@QueryHandler(GetSqliteIntegrityQuery)
export class GetSqliteIntegrityHandler implements IQueryHandler<GetSqliteIntegrityQuery> {
  constructor(
    private readonly chService: Sqlite3ClickHouseService,
    private readonly dbRepo: TypeormSqlite3DatabaseRepository,
  ) {}

  async execute(query: GetSqliteIntegrityQuery) {
    const db = await this.dbRepo.findById(query.databaseId);
    if (!db || db.organizationId !== query.organizationId) {
      return { checks: [] };
    }

    const checks = await this.chService.queryIntegrityChecks({
      instanceId: query.databaseId,
      organizationId: query.organizationId,
      from: query.from,
      to: query.to,
    });

    return { checks };
  }
}
