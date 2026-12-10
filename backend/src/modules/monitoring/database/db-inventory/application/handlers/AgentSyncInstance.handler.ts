import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { AgentSyncInstanceCommand } from "../commands/AgentSyncInstance.command";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IDatabaseInstanceRepository";
import { DatabaseInstanceId } from "../../domain/value-objects/DatabaseInstanceId";

@CommandHandler(AgentSyncInstanceCommand)
export class AgentSyncInstanceHandler implements ICommandHandler<AgentSyncInstanceCommand> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
  ) {}

  async execute(cmd: AgentSyncInstanceCommand) {
    const instance = await this.repo.findById(
      DatabaseInstanceId.create(cmd.instanceId),
    );
    if (!instance || instance.organizationId !== cmd.organizationId) {
      throw new NotFoundException("Instance not found");
    }

    if (cmd.errorMessage) {
      instance.incrementError(cmd.errorMessage);
      if (instance.errorCount > 5) {
        instance.markDegraded(cmd.errorMessage);
      }
    } else {
      instance.resetErrors();
      instance.markOnline(cmd.version, cmd.metadata);
    }

    await this.repo.save(instance);
    return { id: instance.id.value };
  }
}
