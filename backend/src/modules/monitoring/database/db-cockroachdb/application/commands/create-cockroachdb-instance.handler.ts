import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Injectable, ConflictException } from "@nestjs/common";
import { Inject } from "@nestjs/common";
import { CreateCockroachdbInstanceCommand } from "./create-cockroachdb-instance.command";
import { CockroachDBInstance } from "../../domain/entities/cockroachdb-instance.entity";
import { TypeormCockroachdbInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-cockroachdb-instance.repository";

@CommandHandler(CreateCockroachdbInstanceCommand)
@Injectable()
export class CreateCockroachdbInstanceHandler
  implements ICommandHandler<CreateCockroachdbInstanceCommand>
{
  constructor(
    private readonly instanceRepo: TypeormCockroachdbInstanceRepository,
  ) {}

  async execute(
    command: CreateCockroachdbInstanceCommand,
  ): Promise<CockroachDBInstance> {
    if (command.clusterId) {
      const existing = await this.instanceRepo.findByClusterId(
        command.clusterId,
        command.organizationId,
      );
      if (existing) {
        throw new ConflictException(
          "A CockroachDB instance with this cluster ID already exists",
        );
      }
    }

    const instance = new CockroachDBInstance();
    instance.organizationId = command.organizationId;
    instance.name = command.name;
    instance.host = command.host;
    instance.sqlPort = command.sqlPort ?? 26257;
    instance.adminPort = command.adminPort ?? 8080;
    instance.clusterId = command.clusterId ?? "";
    instance.description = command.description ?? null;
    instance.metadata = command.metadata ?? null;
    instance.status = "unknown";

    return this.instanceRepo.save(instance);
  }
}
