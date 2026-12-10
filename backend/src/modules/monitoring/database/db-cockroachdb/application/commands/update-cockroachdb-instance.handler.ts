import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Injectable, NotFoundException } from "@nestjs/common";
import { UpdateCockroachdbInstanceCommand } from "./update-cockroachdb-instance.command";
import { CockroachDBInstance } from "../../domain/entities/cockroachdb-instance.entity";
import { TypeormCockroachdbInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-cockroachdb-instance.repository";

@CommandHandler(UpdateCockroachdbInstanceCommand)
@Injectable()
export class UpdateCockroachdbInstanceHandler
  implements ICommandHandler<UpdateCockroachdbInstanceCommand>
{
  constructor(
    private readonly instanceRepo: TypeormCockroachdbInstanceRepository,
  ) {}

  async execute(
    command: UpdateCockroachdbInstanceCommand,
  ): Promise<{ id: string }> {
    const instance = await this.instanceRepo.findById(
      command.id,
      command.organizationId,
    );
    if (!instance) {
      throw new NotFoundException(
        `CockroachDB instance "${command.id}" not found`,
      );
    }

    if (command.name !== undefined) instance.name = command.name;
    if (command.host !== undefined) instance.host = command.host;
    if (command.sqlPort !== undefined) instance.sqlPort = command.sqlPort;
    if (command.adminPort !== undefined) instance.adminPort = command.adminPort;
    if (command.clusterId !== undefined) instance.clusterId = command.clusterId;
    if (command.description !== undefined)
      instance.description = command.description;
    if (command.metadata !== undefined) instance.metadata = command.metadata;

    await this.instanceRepo.save(instance);

    return { id: instance.id };
  }
}
