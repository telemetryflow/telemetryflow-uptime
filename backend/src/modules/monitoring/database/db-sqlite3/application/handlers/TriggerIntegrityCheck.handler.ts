import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { TriggerIntegrityCheckCommand } from "../commands/TriggerIntegrityCheck.command";
import { Sqlite3ClickHouseService } from "../../infrastructure/services/Sqlite3ClickHouse.service";
import { TypeormSqlite3DatabaseRepository } from "../../infrastructure/persistence/repositories/typeorm-sqlite3-database.repository";

@CommandHandler(TriggerIntegrityCheckCommand)
export class TriggerIntegrityCheckHandler implements ICommandHandler<TriggerIntegrityCheckCommand> {
  constructor(
    private readonly chService: Sqlite3ClickHouseService,
    private readonly dbRepo: TypeormSqlite3DatabaseRepository,
  ) {}

  async execute(command: TriggerIntegrityCheckCommand): Promise<{ status: string; message: string }> {
    const db = await this.dbRepo.findById(command.databaseId);
    if (!db || db.organizationId !== command.organizationId) {
      return { status: "error", message: "Database not found" };
    }

    // Record the integrity check request
    await this.chService.insertIntegrityChecks([
      {
        timestamp: new Date().toISOString(),
        organization_id: command.organizationId,
        workspace_id: "",
        instance_id: command.databaseId,
        check_type: command.checkType,
        status: "triggered",
        message: `Integrity check '${command.checkType}' triggered for ${db.name}`,
        error_count: 0,
        details: { triggered_by: "api" },
      },
    ]);

    return { status: "triggered", message: `Integrity check '${command.checkType}' triggered` };
  }
}
