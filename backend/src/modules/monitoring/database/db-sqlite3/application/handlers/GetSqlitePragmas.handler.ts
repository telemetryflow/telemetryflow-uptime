import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetSqlitePragmasQuery } from "../queries/GetSqlitePragmas.query";
import { TypeormSqlite3DatabaseRepository } from "../../infrastructure/persistence/repositories/typeorm-sqlite3-database.repository";

@QueryHandler(GetSqlitePragmasQuery)
export class GetSqlitePragmasHandler implements IQueryHandler<GetSqlitePragmasQuery> {
  constructor(
    private readonly dbRepo: TypeormSqlite3DatabaseRepository,
  ) {}

  async execute(query: GetSqlitePragmasQuery) {
    const db = await this.dbRepo.findById(query.databaseId);
    if (!db || db.organizationId !== query.organizationId) {
      return null;
    }

    // Return PRAGMA values from metadata and known fields
    const pragmas = [
      { name: "journal_mode", value: db.journalMode, description: "Write-ahead log mode" },
      { name: "page_size", value: String(db.pageSize), description: "Database page size in bytes" },
      { name: "page_count", value: String(db.pageCount), description: "Total number of pages" },
      { name: "database_size", value: String(db.pageCount * db.pageSize), description: "Database size in bytes" },
      { name: "utilization", value: `${db.utilizationPct}%`, description: "Page utilization percentage" },
      { name: "synchronous", value: (db.metadata as any)?.synchronous ?? "NORMAL", description: "Synchronization mode" },
      { name: "cache_size", value: (db.metadata as any)?.cacheSize ?? "-2000", description: "Page cache size" },
      { name: "foreign_keys", value: (db.metadata as any)?.foreignKeys ?? "ON", description: "Foreign key enforcement" },
      { name: "encoding", value: (db.metadata as any)?.encoding ?? "UTF-8", description: "Text encoding" },
      { name: "version", value: (db.metadata as any)?.version ?? "3.44.2", description: "SQLite library version" },
    ];

    return { databaseId: db.id, databaseName: db.name, pragmas };
  }
}
