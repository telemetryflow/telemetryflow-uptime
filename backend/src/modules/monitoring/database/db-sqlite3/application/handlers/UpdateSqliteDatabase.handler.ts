import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { UpdateSqliteDatabaseCommand } from "../commands/UpdateSqliteDatabase.command";
import { TypeormSqlite3DatabaseRepository } from "../../infrastructure/persistence/repositories/typeorm-sqlite3-database.repository";

@CommandHandler(UpdateSqliteDatabaseCommand)
export class UpdateSqliteDatabaseHandler implements ICommandHandler<UpdateSqliteDatabaseCommand> {
  constructor(
    private readonly dbRepo: TypeormSqlite3DatabaseRepository,
  ) {}

  async execute(command: UpdateSqliteDatabaseCommand): Promise<{ id: string }> {
    const existing = await this.dbRepo.findById(command.id);
    if (!existing || existing.organizationId !== command.organizationId) {
      return { id: command.id };
    }

    await this.dbRepo.save({
      ...existing,
      name: command.name ?? existing.name,
      filePath: command.filePath ?? existing.filePath,
      fileSize: command.fileSize ?? existing.fileSize,
      journalMode: command.journalMode ?? existing.journalMode,
      pageCount: command.pageCount ?? existing.pageCount,
      pageSize: command.pageSize ?? existing.pageSize,
      utilizationPct: command.utilizationPct ?? existing.utilizationPct,
      metadata: command.metadata ?? existing.metadata,
    });

    return { id: command.id };
  }
}
