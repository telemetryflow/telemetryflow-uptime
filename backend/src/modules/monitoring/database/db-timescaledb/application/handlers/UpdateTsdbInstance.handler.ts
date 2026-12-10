import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { NotFoundException } from "@nestjs/common";
import { UpdateTsdbInstanceCommand } from "../commands/UpdateTsdbInstance.command";
import { TsdbInstanceRepository } from "../../infrastructure/persistence/repositories/TsdbInstanceRepository";

@CommandHandler(UpdateTsdbInstanceCommand)
export class UpdateTsdbInstanceHandler implements ICommandHandler<UpdateTsdbInstanceCommand> {
  constructor(private readonly instanceRepo: TsdbInstanceRepository) {}

  async execute(command: UpdateTsdbInstanceCommand): Promise<any> {
    if (!(await this.instanceRepo.findById(command.id, command.organizationId))) {
      throw new NotFoundException(`TimescaleDB instance ${command.id} not found`);
    }

    const data: Record<string, unknown> = {};
    if (command.name !== undefined) data.name = command.name;
    if (command.host !== undefined) data.host = command.host;
    if (command.port !== undefined) data.port = command.port;
    if (command.databaseName !== undefined) data.databaseName = command.databaseName;
    if (command.pgVersion !== undefined) data.pgVersion = command.pgVersion;
    if (command.tsdbVersion !== undefined) data.tsdbVersion = command.tsdbVersion;
    if (command.isDistributed !== undefined) data.isDistributed = command.isDistributed;
    if (command.tags !== undefined) data.tags = command.tags;

    return this.instanceRepo.update(command.id, data as any);
  }
}
