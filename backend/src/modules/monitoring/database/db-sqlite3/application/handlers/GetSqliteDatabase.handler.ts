import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetSqliteDatabaseQuery } from "../queries/GetSqliteDatabase.query";
import { TypeormSqlite3DatabaseRepository } from "../../infrastructure/persistence/repositories/typeorm-sqlite3-database.repository";

@QueryHandler(GetSqliteDatabaseQuery)
export class GetSqliteDatabaseHandler implements IQueryHandler<GetSqliteDatabaseQuery> {
  constructor(
    private readonly dbRepo: TypeormSqlite3DatabaseRepository,
  ) {}

  async execute(query: GetSqliteDatabaseQuery) {
    const db = await this.dbRepo.findById(query.id);
    if (!db || db.organizationId !== query.organizationId) {
      return null;
    }
    return {
      id: db.id,
      name: db.name,
      filePath: db.filePath,
      fileSize: db.fileSize,
      journalMode: db.journalMode,
      pageCount: db.pageCount,
      pageSize: db.pageSize,
      utilizationPct: db.utilizationPct,
      status: db.status,
      lastSeenAt: db.lastSeenAt,
      metadata: db.metadata,
      organizationId: db.organizationId,
      createdAt: db.createdAt,
      updatedAt: db.updatedAt,
    };
  }
}
