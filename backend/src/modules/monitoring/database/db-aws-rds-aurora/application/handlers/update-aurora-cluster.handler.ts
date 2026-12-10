import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Logger, NotFoundException } from "@nestjs/common";
import { UpdateAuroraClusterCommand } from "../commands/update-aurora-cluster.command";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";

@CommandHandler(UpdateAuroraClusterCommand)
export class UpdateAuroraClusterHandler implements ICommandHandler<UpdateAuroraClusterCommand> {
  private readonly logger = new Logger(UpdateAuroraClusterHandler.name);

  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
  ) {}

  async execute(command: UpdateAuroraClusterCommand): Promise<{ id: string }> {
    try {
      const existing = await this.clusterRepo.findById(command.clusterId);

      if (!existing) {
        throw new NotFoundException(
          `Aurora cluster '${command.clusterId}' not found`,
        );
      }

      if (existing.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Aurora cluster '${command.clusterId}' not found for this organization`,
        );
      }

      const updated = await this.clusterRepo.save({
        ...existing,
        engineVersion: command.engineVersion ?? existing.engineVersion,
        minAcu: command.minAcu ?? existing.minAcu,
        maxAcu: command.maxAcu ?? existing.maxAcu,
        deletionProtection: command.deletionProtection ?? existing.deletionProtection,
      });

      this.logger.log(
        `Updated Aurora cluster '${existing.clusterIdentifier}' (id=${updated.id})`,
      );

      return { id: updated.id };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to update Aurora cluster '${command.clusterId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
