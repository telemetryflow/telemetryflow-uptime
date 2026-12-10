import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { RegisterTsdbInstanceCommand } from "../commands/RegisterTsdbInstance.command";
import { TsdbInstanceRepository } from "../../infrastructure/persistence/repositories/TsdbInstanceRepository";

@CommandHandler(RegisterTsdbInstanceCommand)
export class RegisterTsdbInstanceHandler implements ICommandHandler<RegisterTsdbInstanceCommand> {
  constructor(private readonly instanceRepo: TsdbInstanceRepository) {}

  async execute(command: RegisterTsdbInstanceCommand): Promise<any> {
    const instance = await this.instanceRepo.save({
      name: command.name,
      host: command.host,
      port: command.port,
      databaseName: command.databaseName,
      pgVersion: command.pgVersion,
      tsdbVersion: command.tsdbVersion,
      isDistributed: command.isDistributed,
      tags: command.tags ?? {},
      organizationId: command.organizationId,
      workspaceId: command.workspaceId,
      tenantId: command.tenantId,
      status: "unknown",
    });
    return instance;
  }
}
