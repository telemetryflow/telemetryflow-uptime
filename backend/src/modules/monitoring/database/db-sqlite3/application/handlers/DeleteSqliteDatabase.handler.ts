import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DeleteSqliteDatabaseCommand } from "../commands/DeleteSqliteDatabase.command";
import { TypeormSqlite3DatabaseRepository } from "../../infrastructure/persistence/repositories/typeorm-sqlite3-database.repository";

@CommandHandler(DeleteSqliteDatabaseCommand)
export class DeleteSqliteDatabaseHandler implements ICommandHandler<DeleteSqliteDatabaseCommand> {
  constructor(
    private readonly dbRepo: TypeormSqlite3DatabaseRepository,
  ) {}

  async execute(command: DeleteSqliteDatabaseCommand): Promise<void> {
    const existing = await this.dbRepo.findById(command.id);
    if (existing && existing.organizationId === command.organizationId) {
      await this.dbRepo.delete(command.id);
    }
  }
}
