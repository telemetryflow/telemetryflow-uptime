import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Injectable, ConflictException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Inject } from "@nestjs/common";
import { v4 as uuidv4 } from "uuid";
import { CreateClickHouseInstanceCommand } from "./create-clickhouse-instance.command";
import { ClickHouseInstance as ClickHouseInstanceMetadata } from "../../domain/entities/clickhouse-instance.entity";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../../db-inventory/domain/repositories/IDatabaseInstanceRepository";
import { DatabaseInstance } from "../../../db-inventory/domain/aggregates/DatabaseInstance";
import { DatabaseInstanceId } from "../../../db-inventory/domain/value-objects/DatabaseInstanceId";
import { DatabaseTypeEnum } from "../../../db-inventory/domain/value-objects/DatabaseType";
import { ProviderEnum } from "../../../db-inventory/domain/value-objects/Provider";
@CommandHandler(CreateClickHouseInstanceCommand)
@Injectable()
export class CreateClickHouseInstanceHandler
  implements ICommandHandler<CreateClickHouseInstanceCommand>
{
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
    @InjectRepository(ClickHouseInstanceMetadata)
    private readonly metadataRepo: Repository<ClickHouseInstanceMetadata>,
  ) {}

  async execute(command: CreateClickHouseInstanceCommand): Promise<{ id: string }> {
    const existing = await this.instanceRepo.findByHostPortDbType(
      command.organizationId,
      command.host,
      command.httpPort,
      null,
      "clickhouse",
    );
    if (existing) {
      throw new ConflictException("A ClickHouse instance with this host:port already exists");
    }

    const instanceId = DatabaseInstanceId.create(uuidv4());

    const instance = DatabaseInstance.register({
      id: instanceId,
      name: command.name,
      type: DatabaseTypeEnum.CLICKHOUSE,
      host: command.host,
      port: command.httpPort,
      provider: ProviderEnum.SELF_HOSTED,
      connectionConfig: { host: command.host, port: command.httpPort } as any,
      collectionConfig: {} as any,
      metadata: command.metadata ?? {},
      organizationId: command.organizationId,
      workspaceId: command.workspaceId,
      tenantId: command.tenantId,
    });

    await this.instanceRepo.save(instance);

    const metadata = this.metadataRepo.create({
      id: uuidv4(),
      instanceId: instanceId.value,
      httpPort: command.httpPort,
      nativePort: command.nativePort,
      clusterName: command.clusterName,
      organizationId: command.organizationId,
    });

    await this.metadataRepo.save(metadata);

    return { id: instanceId.value };
  }
}
