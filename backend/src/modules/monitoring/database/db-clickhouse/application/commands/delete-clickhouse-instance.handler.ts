import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Injectable, NotFoundException } from "@nestjs/common";
import { Inject } from "@nestjs/common";
import { DeleteClickHouseInstanceCommand } from "./delete-clickhouse-instance.command";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../../db-inventory/domain/repositories/IDatabaseInstanceRepository";
import { DatabaseInstanceId } from "../../../db-inventory/domain/value-objects/DatabaseInstanceId";

@CommandHandler(DeleteClickHouseInstanceCommand)
@Injectable()
export class DeleteClickHouseInstanceHandler
  implements ICommandHandler<DeleteClickHouseInstanceCommand>
{
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
  ) {}

  async execute(command: DeleteClickHouseInstanceCommand): Promise<void> {
    const instance = await this.instanceRepo.findById(
      DatabaseInstanceId.create(command.id),
    );
    if (!instance || instance.organizationId !== command.organizationId) {
      throw new NotFoundException(`ClickHouse instance "${command.id}" not found`);
    }

    await this.instanceRepo.softDelete(DatabaseInstanceId.create(command.id));
  }
}
