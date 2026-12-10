import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Injectable, NotFoundException } from "@nestjs/common";
import { DeleteCockroachdbInstanceCommand } from "./delete-cockroachdb-instance.command";
import { TypeormCockroachdbInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-cockroachdb-instance.repository";

@CommandHandler(DeleteCockroachdbInstanceCommand)
@Injectable()
export class DeleteCockroachdbInstanceHandler
  implements ICommandHandler<DeleteCockroachdbInstanceCommand>
{
  constructor(
    private readonly instanceRepo: TypeormCockroachdbInstanceRepository,
  ) {}

  async execute(command: DeleteCockroachdbInstanceCommand): Promise<void> {
    const instance = await this.instanceRepo.findById(
      command.id,
      command.organizationId,
    );
    if (!instance) {
      throw new NotFoundException(
        `CockroachDB instance "${command.id}" not found`,
      );
    }

    await this.instanceRepo.remove(command.id, command.organizationId);
  }
}
