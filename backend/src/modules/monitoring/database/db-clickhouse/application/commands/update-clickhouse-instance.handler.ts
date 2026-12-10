import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Inject } from "@nestjs/common";
import { UpdateClickHouseInstanceCommand } from "./update-clickhouse-instance.command";
import { ClickHouseInstance as ClickHouseInstanceMetadata } from "../../domain/entities/clickhouse-instance.entity";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../../db-inventory/domain/repositories/IDatabaseInstanceRepository";
import { DatabaseInstanceId } from "../../../db-inventory/domain/value-objects/DatabaseInstanceId";

@CommandHandler(UpdateClickHouseInstanceCommand)
@Injectable()
export class UpdateClickHouseInstanceHandler
  implements ICommandHandler<UpdateClickHouseInstanceCommand>
{
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
    @InjectRepository(ClickHouseInstanceMetadata)
    private readonly metadataRepo: Repository<ClickHouseInstanceMetadata>,
  ) {}

  async execute(command: UpdateClickHouseInstanceCommand): Promise<{ id: string }> {
    const instance = await this.instanceRepo.findById(
      DatabaseInstanceId.create(command.id),
    );
    if (!instance || instance.organizationId !== command.organizationId) {
      throw new NotFoundException(`ClickHouse instance "${command.id}" not found`);
    }

    if (command.name !== undefined) instance.update({ name: command.name });
    if (command.host !== undefined) instance.update({ host: command.host });
    await this.instanceRepo.save(instance);

    const metadata = await this.metadataRepo.findOne({
      where: { instanceId: command.id },
    });

    if (metadata) {
      if (command.httpPort !== undefined) metadata.httpPort = command.httpPort;
      if (command.nativePort !== undefined) metadata.nativePort = command.nativePort;
      if (command.clusterName !== undefined) metadata.clusterName = command.clusterName;
      await this.metadataRepo.save(metadata);
    }

    return { id: instance.id.value };
  }
}
