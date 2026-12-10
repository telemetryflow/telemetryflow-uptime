import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DeregisterTsdbInstanceCommand } from "../commands/DeregisterTsdbInstance.command";
import { TsdbInstanceRepository } from "../../infrastructure/persistence/repositories/TsdbInstanceRepository";

@CommandHandler(DeregisterTsdbInstanceCommand)
export class DeregisterTsdbInstanceHandler implements ICommandHandler<DeregisterTsdbInstanceCommand> {
  constructor(private readonly instanceRepo: TsdbInstanceRepository) {}

  async execute(command: DeregisterTsdbInstanceCommand): Promise<void> {
    await this.instanceRepo.softDelete(command.id, command.organizationId);
  }
}
