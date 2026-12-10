import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { SyncCockroachdbInstanceCommand } from "./sync-cockroachdb-instance.command";
import { CockroachDBInstance } from "../../domain/entities/cockroachdb-instance.entity";
import { TypeormCockroachdbInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-cockroachdb-instance.repository";

@CommandHandler(SyncCockroachdbInstanceCommand)
@Injectable()
export class SyncCockroachdbInstanceHandler
  implements ICommandHandler<SyncCockroachdbInstanceCommand>
{
  constructor(
    private readonly instanceRepo: TypeormCockroachdbInstanceRepository,
  ) {}

  async execute(
    command: SyncCockroachdbInstanceCommand,
  ): Promise<CockroachDBInstance> {
    const existing = await this.instanceRepo.findByClusterId(
      command.clusterId,
      command.organizationId,
    );

    if (existing) {
      existing.name = command.name;
      existing.host = command.host;
      if (command.sqlPort !== undefined) existing.sqlPort = command.sqlPort;
      if (command.adminPort !== undefined) existing.adminPort = command.adminPort;
      if (command.version !== undefined) existing.version = command.version;
      if (command.nodes !== undefined) existing.nodes = command.nodes;
      if (command.status !== undefined) existing.status = command.status;
      if (command.metadata !== undefined) existing.metadata = command.metadata;
      existing.lastSeenAt = new Date();

      return this.instanceRepo.save(existing);
    }

    const instance = new CockroachDBInstance();
    instance.organizationId = command.organizationId;
    instance.name = command.name;
    instance.host = command.host;
    instance.sqlPort = command.sqlPort ?? 26257;
    instance.adminPort = command.adminPort ?? 8080;
    instance.clusterId = command.clusterId;
    instance.version = command.version ?? null;
    instance.nodes = command.nodes ?? null;
    instance.status = command.status ?? "unknown";
    instance.metadata = command.metadata ?? null;
    instance.lastSeenAt = new Date();

    return this.instanceRepo.save(instance);
  }
}
