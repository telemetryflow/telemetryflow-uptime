import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { QuerySqliteDatabasesQuery } from "../queries/QuerySqliteDatabases.query";
import { TypeormSqlite3DatabaseRepository } from "../../infrastructure/persistence/repositories/typeorm-sqlite3-database.repository";

@QueryHandler(QuerySqliteDatabasesQuery)
export class QuerySqliteDatabasesHandler implements IQueryHandler<QuerySqliteDatabasesQuery> {
  constructor(
    private readonly dbRepo: TypeormSqlite3DatabaseRepository,
  ) {}

  async execute(query: QuerySqliteDatabasesQuery) {
    const databases = await this.dbRepo.findByOrganization(query.organizationId);

    const filtered = query.status
      ? databases.filter((d) => d.status === query.status)
      : databases;

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const start = (page - 1) * limit;
    const paged = filtered.slice(start, start + limit);

    return {
      databases: paged.map((d) => ({
        id: d.id,
        name: d.name,
        filePath: d.filePath,
        fileSize: d.fileSize,
        journalMode: d.journalMode,
        pageCount: d.pageCount,
        pageSize: d.pageSize,
        utilizationPct: d.utilizationPct,
        status: d.status,
        lastSeenAt: d.lastSeenAt,
        metadata: d.metadata,
        organizationId: d.organizationId,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      })),
      total: filtered.length,
      page,
      limit,
      totalPages: Math.ceil(filtered.length / limit),
    };
  }
}
