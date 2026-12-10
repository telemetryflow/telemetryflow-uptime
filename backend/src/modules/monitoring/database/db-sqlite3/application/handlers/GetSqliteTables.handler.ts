import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetSqliteTablesQuery } from "../queries/GetSqliteTables.query";
import { TypeormSqlite3DatabaseRepository } from "../../infrastructure/persistence/repositories/typeorm-sqlite3-database.repository";
import { TypeormSqlite3TablesCatalogRepository } from "../../infrastructure/persistence/repositories/typeorm-sqlite3-tables-catalog.repository";
import { TypeormSqlite3IndexesCatalogRepository } from "../../infrastructure/persistence/repositories/typeorm-sqlite3-indexes-catalog.repository";

@QueryHandler(GetSqliteTablesQuery)
export class GetSqliteTablesHandler implements IQueryHandler<GetSqliteTablesQuery> {
  constructor(
    private readonly dbRepo: TypeormSqlite3DatabaseRepository,
    private readonly tablesRepo: TypeormSqlite3TablesCatalogRepository,
    private readonly indexesRepo: TypeormSqlite3IndexesCatalogRepository,
  ) {}

  async execute(query: GetSqliteTablesQuery) {
    const db = await this.dbRepo.findById(query.databaseId);
    if (!db || db.organizationId !== query.organizationId) {
      return { tables: [], indexes: [] };
    }

    const tables = await this.tablesRepo.findByDatabaseId(query.databaseId);
    const indexes = await this.indexesRepo.findByDatabaseId(query.databaseId);

    return {
      tables: tables.map((t) => ({
        id: t.id,
        tableName: t.tableName,
        tableType: t.tableType,
        rowCount: t.rowCount,
        columnCount: t.columnCount,
        indexCount: t.indexCount,
        withoutRowid: t.withoutRowid,
        strictMode: t.strictMode,
        sqlDefinition: t.sqlDefinition,
      })),
      indexes: indexes.map((i) => ({
        id: i.id,
        indexName: i.indexName,
        tableName: i.tableName,
        isUnique: i.isUnique,
        isPrimary: i.isPrimary,
        columns: i.columns,
        sqlDefinition: i.sqlDefinition,
      })),
    };
  }
}
