import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { SyncSqliteDatabaseCommand } from "../commands/SyncSqliteDatabase.command";
import { TypeormSqlite3DatabaseRepository } from "../../infrastructure/persistence/repositories/typeorm-sqlite3-database.repository";

@CommandHandler(SyncSqliteDatabaseCommand)
export class SyncSqliteDatabaseHandler implements ICommandHandler<SyncSqliteDatabaseCommand> {
  constructor(
    private readonly dbRepo: TypeormSqlite3DatabaseRepository,
  ) {}

  async execute(command: SyncSqliteDatabaseCommand): Promise<{ id: string }> {
    const existing = await this.dbRepo.findByName(command.organizationId, command.name);

    if (existing) {
      await this.dbRepo.save({
        ...existing,
        fileSize: command.fileSize ?? existing.fileSize,
        journalMode: command.journalMode ?? existing.journalMode,
        pageCount: command.pageCount ?? existing.pageCount,
        pageSize: command.pageSize ?? existing.pageSize,
        utilizationPct: command.utilizationPct ?? existing.utilizationPct,
        metadata: command.metadata ?? existing.metadata,
        status: "healthy",
        lastSeenAt: new Date(),
      });
      return { id: existing.id };
    }

    const entity = await this.dbRepo.save({
      organizationId: command.organizationId,
      name: command.name,
      filePath: command.filePath,
      fileSize: command.fileSize ?? 0,
      journalMode: command.journalMode ?? "wal",
      pageCount: command.pageCount ?? 0,
      pageSize: command.pageSize ?? 4096,
      utilizationPct: command.utilizationPct ?? 0,
      status: "healthy",
      lastSeenAt: new Date(),
      metadata: command.metadata ?? {},
    });

    return { id: entity.id };
  }
}
